import Patient from '../models/Patient.js';
export function sharedScope(account) {
  return { familyId: account.familyId, personalOwner: null };
}
export async function personalProfile(account, session = null) {
  return Patient.findOneAndUpdate(
    {
      _id: account._id,
      personalOwner: account._id,
      familyId: account.familyId,
    },
    {
      $setOnInsert: {
        name: account.name,
        age: null,
        phoneNumber: account.mobile || '',
        demo: account.email.endsWith('@demo.invalid'),
      },
    },
    { upsert: true, new: true, session },
  );
}
export async function selectMember(req, res, next) {
  const id = req.get('x-care-member');
  if (!id || id === 'self') req.patient = await personalProfile(req.account);
  else {
    if (!/^[a-f0-9]{24}$/i.test(id))
      return res.status(400).json({ error: 'Invalid member.' });
    req.patient = await Patient.findOne({
      _id: id,
      familyId: req.account.familyId,
      $or: [{ personalOwner: null }, { personalOwner: req.account._id }],
    });
    if (!req.patient)
      return res.status(404).json({ error: 'Member unavailable.' });
  }
  next();
}
export function memberEditor(req, res, next) {
  if (
    req.account.role === 'OWNER' ||
    String(req.patient.personalOwner) === req.account.id
  )
    return next();
  res
    .status(403)
    .json({ error: 'Only the family owner can edit this shared profile.' });
}
export function memberRoom(patient) {
  return patient.personalOwner
    ? 'account:' + patient.personalOwner
    : 'family:' + patient.familyId;
}
