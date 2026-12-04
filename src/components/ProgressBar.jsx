function ProgressBar({ percent = 0 }) {
  const safePercent = Math.min(100, Math.max(0, Math.round(percent)));

  return (
    <div className="progress-wrapper">
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${safePercent}%` }} />
      </div>
      <span className="progress-label">{safePercent}%</span>
    </div>
  );
}

export default ProgressBar;
