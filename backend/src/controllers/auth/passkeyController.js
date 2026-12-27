const passkeyService = require("../../services/passkeyService");
const {
  resolveAuthSubject,
  findSubjectById,
  isSubjectActive,
  buildLoginResponse,
} = require("../../services/authSessionService");

const { PasskeyError } = passkeyService;

const sendError = (res, err) => {
  if (err instanceof PasskeyError) {
    return res.status(err.status).json({ error: err.error, message: err.message });
  }
  console.error(`Passkey error: ${err && err.message}`);
  return res.status(500).json({ error: "INTERNAL_ERROR", message: "Something went wrong, please try again" });
};

const handle = (action) => async (req, res) => {
  try {
    await action(req, res);
  } catch (err) {
    sendError(res, err);
  }
};

exports.webRegisterOptions = handle(async (req, res) => {
  const subject = await resolveAuthSubject(req.user);
  if (!subject) throw passkeyService.ERR.userNotFound();
  res.status(200).json(await passkeyService.getWebRegisterOptions(subject.subjectType, subject.doc._id, req));
});

exports.webRegisterVerify = handle(async (req, res) => {
  const subject = await resolveAuthSubject(req.user);
  if (!subject) throw passkeyService.ERR.userNotFound();
  res.status(200).json(await passkeyService.verifyWebRegister(subject.subjectType, subject.doc._id, req.body, req));
});

exports.webLoginOptions = handle(async (req, res) => {
  res.status(200).json(await passkeyService.getWebLoginOptions(req.body || {}, req));
});

exports.webLoginVerify = handle(async (req, res) => {
  const { subjectType, subjectId } = await passkeyService.verifyWebLogin(req.body, req);
  const doc = await findSubjectById(subjectType, subjectId);
  if (!doc) {
    return res.status(404).json({ error: "USER_NOT_FOUND", message: "Account not found" });
  }
  if (!isSubjectActive(subjectType, doc)) {
    return res.status(403).json({
      error: "USER_INACTIVE",
      message: "Your account has been deactivated. Contact admin.",
    });
  }
  const login = await buildLoginResponse({ subjectType, doc, req });
  res.status(200).json(login);
});

exports.list = handle(async (req, res) => {
  const subject = await resolveAuthSubject(req.user);
  if (!subject) throw passkeyService.ERR.userNotFound();
  const passkeys = await passkeyService.listSubjectPasskeys(subject.subjectType, subject.doc._id);
  res.status(200).json({ passkeys });
});

exports.revoke = handle(async (req, res) => {
  const subject = await resolveAuthSubject(req.user);
  if (!subject) throw passkeyService.ERR.userNotFound();
  res.status(200).json(await passkeyService.revokeSubjectPasskey(subject.subjectType, subject.doc._id, req.params.id));
});
