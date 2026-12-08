import { useState } from "react";
import toast from "react-hot-toast";
import { Gift, PackageX, CheckCircle2 } from "lucide-react";
import api, { assetUrl } from "../../services/api";
import { useApi } from "../../hooks/useApi";
import { ConfirmDialog, EmptyState, ErrorState, Loader, PageHeader, StatusPill, Hash } from "../../components/ui";
import DynamicIcon from "../../components/DynamicIcon";
import { fmtDate } from "../../utils/format";

export default function RewardsStore() {
  const rewards = useApi("/rewards");
  const overview = useApi("/students/me/overview");
  const mine = useApi("/students/me/redemptions");
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  if (rewards.loading || overview.loading) return <Loader />;
  if (rewards.error) return <ErrorState error={rewards.error} onRetry={rewards.reload} />;
  if (overview.error) return <ErrorState error={overview.error} onRetry={overview.reload} />;
  const balance = overview.data.balance;

  const redeem = async () => {
    setBusy(true);
    try {
      const r = await api.post("/redemptions", { rewardId: target.id });
      toast.success(`Redeemed "${target.name}". New balance: ${r.newBalance ?? balance - target.pointsCost} points`, { duration: 6000 });
      setTarget(null);
      rewards.reload({ silent: true });
      overview.reload({ silent: true });
      mine.reload({ silent: true });
    } catch (e) {
      toast.error(e.pending ? "Submitted to the blockchain — waiting for confirmation." : e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Rewards store"
        description="Spend your points. Each redemption is signed by your wallet and recorded on the blockchain."
        actions={
          <div className="rounded-2xl bg-navy-900 px-5 py-2.5 text-white">
            <span className="text-xs text-white/60">Your balance</span>
            <p className="font-display text-xl font-bold leading-tight">{balance} pts</p>
          </div>
        }
      />
      {!rewards.data.length ? (
        <div className="card">
          <EmptyState icon={Gift} title="No rewards available" message="The administration has not published rewards yet." />
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {rewards.data.map((r) => {
            const missing = r.pointsCost - balance;
            const outOfStock = r.quantity <= 0;
            const affordable = missing <= 0;
            return (
              <article key={r.id} className="card flex flex-col overflow-hidden">
                <div className={`grid h-32 place-items-center ${affordable && !outOfStock ? "bg-gradient-to-br from-royal-600 to-violet-600" : "bg-mist-200"}`}>
                  {r.imageUrl ? <img src={assetUrl(r.imageUrl)} alt="" className="h-full w-full object-cover" /> : <DynamicIcon name={r.icon} fallback="Gift" className={`h-12 w-12 ${affordable && !outOfStock ? "text-white" : "text-mist-400"}`} strokeWidth={1.6} />}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-lg font-bold">{r.name}</h3>
                  <p className="mt-1 flex-1 text-sm text-mist-600">{r.description}</p>
                  <div className="mt-4 flex items-end justify-between">
                    <p className="font-display text-2xl font-bold text-navy-900">
                      {r.pointsCost}
                      <span className="ml-1 text-sm font-medium text-mist-500">pts</span>
                    </p>
                    <p className={`text-xs font-medium ${outOfStock ? "text-red-600" : r.quantity < 5 ? "text-amber-600" : "text-mist-500"}`}>{outOfStock ? "Out of stock" : `${r.quantity} left`}</p>
                  </div>
                  {!affordable && !outOfStock && (
                    <div className="mt-3">
                      <div className="h-1.5 overflow-hidden rounded-full bg-mist-200">
                        <div className="h-full rounded-full bg-violet-500" style={{ width: `${Math.round((balance / r.pointsCost) * 100)}%` }} />
                      </div>
                      <p className="mt-1.5 text-xs text-mist-500">You need {missing} more points</p>
                    </div>
                  )}
                  <button className="btn-primary mt-4 w-full" disabled={!affordable || outOfStock} onClick={() => setTarget(r)}>
                    {outOfStock ? <><PackageX className="h-4 w-4" /> Out of stock</> : affordable ? "Redeem" : `Need ${missing} more points`}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <section className="card mt-8">
        <h2 className="px-5 pt-5 text-lg font-semibold">My redemptions</h2>
        {mine.data?.length ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="border-y border-mist-200 bg-mist-50">
                <tr><th className="table-head">Reward</th><th className="table-head">Points</th><th className="table-head">Date</th><th className="table-head">Status</th><th className="table-head">Transaction</th></tr>
              </thead>
              <tbody className="divide-y divide-mist-100">
                {mine.data.map((r) => (
                  <tr key={r.id}>
                    <td className="table-cell font-medium text-navy-900">{r.reward.name}</td>
                    <td className="table-cell">-{r.pointsSpent}</td>
                    <td className="table-cell">{fmtDate(r.createdAt)}</td>
                    <td className="table-cell">
                      <div className="flex items-center gap-2">
                        <StatusPill status={r.status} />
                        {r.fulfilled && <span className="inline-flex items-center gap-1 text-xs text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> Fulfilled</span>}
                      </div>
                    </td>
                    <td className="table-cell"><Hash value={r.txHash} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 pb-6 pt-2 text-sm text-mist-500">You haven't redeemed anything yet.</p>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(target)}
        title={`Redeem ${target?.name}?`}
        confirmLabel={busy ? "Waiting for the blockchain…" : `Redeem for ${target?.pointsCost} points`}
        busy={busy}
        onConfirm={redeem}
        onClose={() => setTarget(null)}
      >
        <p className="text-sm text-mist-600">
          {target?.pointsCost} points will be deducted from your on-chain balance. You'll have <span className="font-semibold text-navy-900">{balance - (target?.pointsCost || 0)} points</span> left. This cannot be undone.
        </p>
      </ConfirmDialog>
    </div>
  );
}
