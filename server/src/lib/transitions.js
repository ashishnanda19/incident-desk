// Allowed next statuses for each status. Incident.changeStatus() rejects anything not listed with a 409.
const TRANSITIONS = {
  open: ['investigating', 'mitigated', 'resolved'],
  investigating: ['mitigated', 'resolved'],
  mitigated: ['investigating', 'resolved'],
  resolved: ['investigating'],
};

function allowedNextStatuses(status) {
  return TRANSITIONS[status] || [];
}

function canTransition(from, to) {
  return allowedNextStatuses(from).includes(to);
}

module.exports = { TRANSITIONS, allowedNextStatuses, canTransition };
