import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <p className="font-display text-7xl font-extrabold text-royal-600">404</p>
        <h1 className="mt-3 text-2xl font-bold">This page does not exist</h1>
        <p className="mt-2 text-mist-500">Check the address, or go back to your dashboard.</p>
        <Link to="/" className="btn-primary mt-6">
          Go to my dashboard
        </Link>
      </div>
    </div>
  );
}
