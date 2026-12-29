const compression = require("compression");

// A handler that sets Content-Encoding itself has chosen how its body is sent.
// The VCF export does this ("identity") because it streams a ZIP file whose
// Content-Length must be preserved for download progress.
const filter = (req, res) =>
  !res.getHeader("Content-Encoding") && compression.filter(req, res);

module.exports = compression({ filter });
