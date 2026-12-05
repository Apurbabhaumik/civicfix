import { Link } from 'react-router-dom';
import Button from '../components/Button';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper px-6 text-center">
      <p className="font-display text-6xl text-ink">404</p>
      <h1 className="mt-4 font-display text-2xl text-ink">This page doesn't exist</h1>
      <p className="mt-2 max-w-sm text-sm text-ink-soft">
        The page you're looking for may have been moved or the link is incorrect.
      </p>
      <Link to="/" className="mt-8">
        <Button variant="outline">Back to home</Button>
      </Link>
    </div>
  );
}
