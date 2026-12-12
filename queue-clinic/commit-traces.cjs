// Emit a portable comparison input without running a database in the browser.
const {policies,faults,run}=require('./commit.js')
const result={}
for(const policy of policies)for(const fault of faults)result[policy+'/'+fault]=run(policy,fault)
process.stdout.write(JSON.stringify(result))
