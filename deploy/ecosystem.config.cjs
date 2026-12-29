module.exports = {
    apps: [{
        name: "dashboard-pmnp",
        script: "./proxy.js",
        env: {
            NODE_ENV: "production",
            VITE_PROXY_PORT: 3000
        },
        instances: 1,
        exec_mode: "fork"
    }]
};
