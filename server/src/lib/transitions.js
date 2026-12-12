// Allowed next statuses for each status. Anything not listed here is rejected with 409.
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
