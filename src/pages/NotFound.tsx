import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="space-y-3 py-20 text-center">
      <p className="font-display text-5xl text-[var(--accent)]">404</p>
      <p className="text-muted">That page does not exist.</p>
      <Link to="/" className="text-[var(--accent)] underline">
        Back to the dashboard
      </Link>
    </div>
  );
}
