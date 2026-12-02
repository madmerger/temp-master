type Connection = 'Connecting' | 'Connected' | 'Disconnected';

interface NavbarProps {
  connection: Connection;
  dark: boolean;
  onToggleDarkMode: () => void;
}

const connectionStyles: Record<Connection, string> = {
  Connecting: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200',
  Connected: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  Disconnected: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
};

export function Navbar({ connection, dark, onToggleDarkMode }: NavbarProps) {
  return (
    <nav className="sticky top-0 z-10 border-b border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
      <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <a href="/" className="text-lg font-semibold">Temp Master Dashboard</a>
        <div className="flex items-center gap-3">
          <span role="status" className={`rounded-full px-3 py-1 text-xs font-semibold ${connectionStyles[connection]}`}>
            {connection}
          </span>
          <button
            type="button"
            aria-label="Dark mode"
            aria-pressed={dark}
            title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={onToggleDarkMode}
            className="rounded-lg border border-gray-300 p-2 text-gray-700 hover:bg-gray-100 focus-visible:outline-blue-500 dark:border-gray-600 dark:text-gray-100 dark:hover:bg-gray-700"
          >
            <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              {dark ? (
                <>
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
                </>
              ) : (
                <path d="M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10Z" />
              )}
            </svg>
          </button>
        </div>
      </div>
    </nav>
  );
}
