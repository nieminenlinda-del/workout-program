export function AppTabs({
  current,
  onToday,
  onDashboard,
  onLog,
}: {
  current: 'os' | 'today' | 'dashboard' | 'log';
  onToday: () => void;
  onDashboard: () => void;
  onLog: () => void;
}) {
  const tabs = [
    { id: 'os' as const, label: 'OS', onClick: onDashboard },
    { id: 'today' as const, label: 'Today', onClick: onToday },
    { id: 'log' as const, label: 'Log', onClick: onLog },
  ];
  return (
    <nav className="dash-tabs" aria-label="Sections">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={`dash-tab ${current === tab.id || (current === 'dashboard' && tab.id === 'os') ? 'on' : ''}`}
          aria-current={current === tab.id ? 'page' : undefined}
          onClick={tab.onClick}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
