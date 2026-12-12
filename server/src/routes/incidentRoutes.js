const { Router } = require('express');
const validate = require('../middleware/validate');
const controller = require('../controllers/incidentController');
const {
  idParams,
  listQuery,
  createIncidentBody,
  updateIncidentBody,
  noteBody,
  postmortemBody,
} = require('../validators/incidentSchemas');

const router = Router();

router.get('/', validate({ query: listQuery }), controller.listIncidents);
router.post('/', validate({ body: createIncidentBody }), controller.createIncident);
router.get('/:id', validate({ params: idParams }), controller.getIncident);
router.patch(
  '/:id',
  validate({ params: idParams, body: updateIncidentBody }),
  controller.updateIncident,
);
router.delete('/:id', validate({ params: idParams }), controller.deleteIncident);
router.post(
  '/:id/notes',
  validate({ params: idParams, body: noteBody }),
  controller.addNote,
);
router.put(
  '/:id/postmortem',
  validate({ params: idParams, body: postmortemBody }),
  controller.updatePostmortem,
);

module.exports = router;
