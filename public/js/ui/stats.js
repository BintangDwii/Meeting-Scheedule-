export function renderStats(meetings) {
  const withStatus = status => meetings.filter(meeting => meeting.status === status).length;
  document.getElementById('totalCount').textContent = meetings.length;
  document.getElementById('plannedCount').textContent = withStatus('Planned');
  document.getElementById('completedCount').textContent = withStatus('Completed');
  document.getElementById('rescheduledCount').textContent = withStatus('Rescheduled');
}
