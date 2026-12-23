require('./builder')('win32').catch(error => {
  console.error(error);
  process.exitCode = 1;
});
