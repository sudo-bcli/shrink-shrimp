require('./builder')('linux').catch(error => {
  console.error(error);
  process.exitCode = 1;
});
