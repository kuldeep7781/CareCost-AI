
const errorMiddleware = (err, req, res, next) => {
  console.error(err);

  if (err.name === "ValidationError") {
    return res.status(400).json({
      message: "Database validation failed",
      errors: Object.values(err.errors).map(e => e.message)
    });
  }

  if (err.name === "CastError") {
    return res.status(400).json({
      message: "Invalid resource ID"
    });
  }

  res.status(err.statusCode || 500).json({
    message: err.statusCode
      ? err.message
      : "Internal server error"
  });
};

export default errorMiddleware;
