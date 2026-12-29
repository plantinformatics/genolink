// Vite injects import.meta.env at build time; Jest reads the same names from
// process.env instead.
module.exports = ({ types: t }) => ({
  visitor: {
    MetaProperty(path) {
      const { parentPath } = path;
      if (parentPath.isMemberExpression() && !parentPath.node.computed) {
        parentPath.replaceWith(
          t.memberExpression(t.identifier("process"), t.identifier("env")),
        );
      }
    },
  },
});
