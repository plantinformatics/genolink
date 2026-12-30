// Lets identical concurrent calls share one piece of work. An entry lives only
// while its promise is pending, so nothing is cached once the work settles.
const createInFlightSharer = () => {
  const pending = new Map();

  return (key, work) => {
    const existing = pending.get(key);
    if (existing) return existing;

    const promise = Promise.resolve()
      .then(work)
      .finally(() => pending.delete(key));

    pending.set(key, promise);
    return promise;
  };
};

module.exports = createInFlightSharer;
