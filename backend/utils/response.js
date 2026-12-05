function sendSuccess(res, data, status = 200) {
  return res.status(status).json({
    success: true,
    data,
  });
}

function sendError(res, status, code, message, fields) {
  const error = { code, message };
  if (fields && Object.keys(fields).length > 0) {
    error.fields = fields;
  }
  return res.status(status).json({
    success: false,
    error,
  });
}

module.exports = {
  sendSuccess,
  sendError,
};
