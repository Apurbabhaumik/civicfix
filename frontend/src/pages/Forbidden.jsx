import { Link } from 'react-router-dom';
import Button from '../components/Button';

export default function Forbidden() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper px-6 text-center">
      <p className="font-display text-6xl text-brick">403</p>
      <h1 className="mt-4 font-display text-2xl text-ink">You don't have access to this page</h1>
      <p className="mt-2 max-w-sm text-sm text-ink-soft">
        This area is restricted to a different role. If you think that's a mistake, contact your administrator.
      </p>
      <Link to="/" className="mt-8">
        <Button variant="outline">Back to home</Button>
      </Link>
    </div>
  );
}
