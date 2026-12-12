// pm2 start deploy/ecosystem.config.cjs && pm2 save
module.exports = {
  apps: [{
    name: "admin-panel",
    script: "npm",
    args: "start -- -p 3010",
    cwd: __dirname + "/..",
    env: { NODE_ENV: "production" },
  }],
};
