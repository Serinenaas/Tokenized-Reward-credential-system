// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title StudentRewardSystem
 * @notice University reward points, achievement records and credential hashes.
 *
 * Design notes
 * - Points are internal balances (not an ERC-20): they cannot be transferred
 *   between students, only awarded by authorised accounts and redeemed.
 * - No personal data is stored on-chain: only wallet addresses, opaque
 *   achievement identifiers (bytes32) and credential hashes (bytes32).
 * - Every achievement identifier can be used once, which makes duplicate
 *   rewards impossible even if the off-chain backend retries a request.
 * - Every redemption identifier can be used once, which prevents replayed or
 *   double-submitted redemptions.
 */
contract StudentRewardSystem {
    // ------------------------------------------------------------------
    // Errors (clear, cheap revert reasons)
    // ------------------------------------------------------------------
    error NotAdmin();
    error NotAuthorized();
    error InvalidAddress();
    error InvalidAmount();
    error InvalidIdentifier();
    error InvalidHash();
    error AchievementAlreadyRegistered(bytes32 achievementId);
    error CredentialAlreadyRegistered(bytes32 credentialHash);
    error CredentialNotFound(bytes32 credentialHash);
    error CredentialAlreadyRevoked(bytes32 credentialHash);
    error RedemptionAlreadyProcessed(bytes32 redemptionId);
    error InsufficientBalance(uint256 available, uint256 required);
    error ReentrantCall();

    // ------------------------------------------------------------------
    // Types
    // ------------------------------------------------------------------
    struct Achievement {
        address student;
        bytes32 credentialHash;
        uint256 points;
        uint256 timestamp;
        address issuer;
        bool exists;
    }

    struct Credential {
        address student;
        bytes32 achievementId;
        uint256 timestamp;
        address issuer;
        bool exists;
        bool revoked;
    }

    struct Redemption {
        address student;
        uint256 amount;
        uint256 timestamp;
        bool exists;
    }

    // ------------------------------------------------------------------
    // Storage
    // ------------------------------------------------------------------
    uint256 public constant MAX_POINTS_PER_AWARD = 10_000;

    address public admin;
    mapping(address => bool) public organizers;

    mapping(address => uint256) private _balances;
    mapping(address => uint256) public totalEarned;
    mapping(address => uint256) public totalSpent;

    mapping(bytes32 => Achievement) private _achievements;
    mapping(bytes32 => Credential) private _credentials;
    mapping(bytes32 => Redemption) private _redemptions;

    uint256 public totalPointsAwarded;
    uint256 public totalPointsRedeemed;
    uint256 public achievementCount;
    uint256 public redemptionCount;

    uint256 private _lock = 1;

    // ------------------------------------------------------------------
    // Events
    // ------------------------------------------------------------------
    event PointsAwarded(
        address indexed student,
        bytes32 indexed achievementId,
        uint256 amount,
        uint256 newBalance,
        address indexed issuer
    );
    event PointsRedeemed(
        address indexed student,
        bytes32 indexed redemptionId,
        uint256 amount,
        uint256 newBalance
    );
    event AchievementRegistered(
        bytes32 indexed achievementId,
        bytes32 indexed credentialHash,
        address indexed student,
        address issuer
    );
    event CredentialRevoked(bytes32 indexed credentialHash, address indexed revokedBy);
    event OrganizerAuthorizationChanged(address indexed organizer, bool authorized, address indexed changedBy);
    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin);

    // ------------------------------------------------------------------
    // Modifiers
    // ------------------------------------------------------------------
    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAdmin();
        _;
    }

    modifier onlyAuthorized() {
        if (msg.sender != admin && !organizers[msg.sender]) revert NotAuthorized();
        _;
    }

    modifier nonReentrant() {
        if (_lock != 1) revert ReentrantCall();
        _lock = 2;
        _;
        _lock = 1;
    }

    constructor() {
        admin = msg.sender;
        emit AdminTransferred(address(0), msg.sender);
    }

    // ------------------------------------------------------------------
    // Role management
    // ------------------------------------------------------------------
    function setOrganizer(address organizer, bool authorized) external onlyAdmin {
        if (organizer == address(0)) revert InvalidAddress();
        organizers[organizer] = authorized;
        emit OrganizerAuthorizationChanged(organizer, authorized, msg.sender);
    }

    function transferAdmin(address newAdmin) external onlyAdmin {
        if (newAdmin == address(0)) revert InvalidAddress();
        emit AdminTransferred(admin, newAdmin);
        admin = newAdmin;
    }

    function isAuthorized(address account) external view returns (bool) {
        return account == admin || organizers[account];
    }

    // ------------------------------------------------------------------
    // Awarding points (also registers the achievement + credential hash)
    // ------------------------------------------------------------------
    function awardPoints(
        address student,
        uint256 amount,
        bytes32 achievementId,
        bytes32 credentialHash
    ) external onlyAuthorized nonReentrant {
        if (amount == 0 || amount > MAX_POINTS_PER_AWARD) revert InvalidAmount();
        _registerAchievement(student, achievementId, credentialHash, amount);

        // Effects only: no external calls are made by this contract.
        _balances[student] += amount;
        totalEarned[student] += amount;
        totalPointsAwarded += amount;

        emit PointsAwarded(student, achievementId, amount, _balances[student], msg.sender);
    }

    /// @notice Register an achievement that carries no points (e.g. a manually awarded badge).
    function registerAchievement(
        address student,
        bytes32 achievementId,
        bytes32 credentialHash
    ) external onlyAuthorized nonReentrant {
        _registerAchievement(student, achievementId, credentialHash, 0);
    }

    function _registerAchievement(
        address student,
        bytes32 achievementId,
        bytes32 credentialHash,
        uint256 points
    ) private {
        if (student == address(0) || student == msg.sender) revert InvalidAddress();
        if (achievementId == bytes32(0)) revert InvalidIdentifier();
        if (credentialHash == bytes32(0)) revert InvalidHash();
        if (_achievements[achievementId].exists) revert AchievementAlreadyRegistered(achievementId);
        if (_credentials[credentialHash].exists) revert CredentialAlreadyRegistered(credentialHash);

        _achievements[achievementId] = Achievement({
            student: student,
            credentialHash: credentialHash,
            points: points,
            timestamp: block.timestamp,
            issuer: msg.sender,
            exists: true
        });
        _credentials[credentialHash] = Credential({
            student: student,
            achievementId: achievementId,
            timestamp: block.timestamp,
            issuer: msg.sender,
            exists: true,
            revoked: false
        });
        achievementCount += 1;

        emit AchievementRegistered(achievementId, credentialHash, student, msg.sender);
    }

    // ------------------------------------------------------------------
    // Redemption
    // ------------------------------------------------------------------
    /// @notice A student redeems their own points (msg.sender is the student).
    function redeemPoints(uint256 amount, bytes32 redemptionId) external nonReentrant {
        _redeem(msg.sender, amount, redemptionId);
    }

    function _redeem(address student, uint256 amount, bytes32 redemptionId) private {
        if (amount == 0) revert InvalidAmount();
        if (redemptionId == bytes32(0)) revert InvalidIdentifier();
        if (_redemptions[redemptionId].exists) revert RedemptionAlreadyProcessed(redemptionId);
        uint256 balance = _balances[student];
        if (balance < amount) revert InsufficientBalance(balance, amount);

        // Checks done; apply all state changes together.
        _balances[student] = balance - amount;
        totalSpent[student] += amount;
        totalPointsRedeemed += amount;
        redemptionCount += 1;
        _redemptions[redemptionId] = Redemption({
            student: student,
            amount: amount,
            timestamp: block.timestamp,
            exists: true
        });

        emit PointsRedeemed(student, redemptionId, amount, _balances[student]);
    }

    // ------------------------------------------------------------------
    // Credential revocation
    // ------------------------------------------------------------------
    function revokeCredential(bytes32 credentialHash) external onlyAdmin {
        Credential storage c = _credentials[credentialHash];
        if (!c.exists) revert CredentialNotFound(credentialHash);
        if (c.revoked) revert CredentialAlreadyRevoked(credentialHash);
        c.revoked = true;
        emit CredentialRevoked(credentialHash, msg.sender);
    }

    // ------------------------------------------------------------------
    // Read functions
    // ------------------------------------------------------------------
    function getBalance(address student) external view returns (uint256) {
        return _balances[student];
    }

    function isAchievementRegistered(bytes32 achievementId) external view returns (bool) {
        return _achievements[achievementId].exists;
    }

    function getAchievement(bytes32 achievementId)
        external
        view
        returns (address student, bytes32 credentialHash, uint256 points, uint256 timestamp, address issuer, bool exists)
    {
        Achievement memory a = _achievements[achievementId];
        return (a.student, a.credentialHash, a.points, a.timestamp, a.issuer, a.exists);
    }

    /// @return exists   the hash was registered
    /// @return valid    registered and not revoked
    /// @return revoked  revoked by the admin
    function verifyCredential(bytes32 credentialHash)
        external
        view
        returns (bool exists, bool valid, bool revoked, address student, bytes32 achievementId, uint256 timestamp, address issuer)
    {
        Credential memory c = _credentials[credentialHash];
        return (c.exists, c.exists && !c.revoked, c.revoked, c.student, c.achievementId, c.timestamp, c.issuer);
    }

    function isRedemptionProcessed(bytes32 redemptionId) external view returns (bool) {
        return _redemptions[redemptionId].exists;
    }

    function getRedemption(bytes32 redemptionId)
        external
        view
        returns (address student, uint256 amount, uint256 timestamp, bool exists)
    {
        Redemption memory r = _redemptions[redemptionId];
        return (r.student, r.amount, r.timestamp, r.exists);
    }

    function getStudentSummary(address student)
        external
        view
        returns (uint256 balance, uint256 earned, uint256 spent)
    {
        return (_balances[student], totalEarned[student], totalSpent[student]);
    }
}
