export function ErrorAlert({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-lg bg-red-100 px-4 py-3 text-sm text-red-900 dark:bg-red-950 dark:text-red-200">
      <strong>Error.</strong> {message}
    </div>
  );
}
