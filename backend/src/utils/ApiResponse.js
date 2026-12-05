// Every successful response in the API follows this exact shape, so the
// frontend never has to guess whether data is nested under .data, .result,
// .payload, etc. across different endpoints.
function sendSuccess(res, statusCode, message, data = null) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

module.exports = { sendSuccess };
