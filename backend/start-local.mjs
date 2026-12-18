// Preloaded by accounts:start before the server binds its socket.
// Existing database and Google configuration are preserved.
if (!process.env.AUTH_HOST) process.env.AUTH_HOST = '0.0.0.0';
