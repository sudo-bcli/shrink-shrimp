require('./builder')('darwin').catch(error => {
  console.error(error);
  process.exitCode = 1;
});
