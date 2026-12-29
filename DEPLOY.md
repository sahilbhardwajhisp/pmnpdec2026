# Dashboard Deployment Guide

To deploy the Dashboard as a subdomain (`dashboard.pmnplana-training.com`) on the same server running ODK Central, we need to handle the port conflict because ODK is already using ports 80 and 443.

## Strategy: Reverse Proxy

We will set up an Nginx Reverse Proxy on the host machine that sits in front of both applications:
1.  **Main Domain** (`pmnplana-training.com`) -> Forwards to ODK Central (moved to port 8080).
2.  **Dashboard Subdomain** (`dashboard.pmnplana-training.com`) -> Forwards to the Dashboard App (Node.js on port 3000).

---

## Step 1: Prepare the Dashboard App

1.  Upload the `pmnp-lana-react` folder to the server (e.g., `/home/ubuntu/pmnp-lana-react`).
2.  Install dependencies and build:
    ```bash
    cd pmnp-lana-react
    npm install
    npm run build
    ```
3.  **Configure Environment**:
    Make sure to create a `.env` file in the root directory (same level as `proxy.js`).
    ```bash
    cp .env.example .env
    nano .env
    # Update ODK credentials and settings
    ```
4.  Install PM2 (Process Manager) globally:
    ```bash
    sudo npm install -g pm2
    ```
4.  Start the Dashboard server:
    ```bash
    pm2 start deploy/ecosystem.config.cjs
    pm2 save
    ```
    *The dashboard is now running locally on port 3000.*

---

## Step 2: Reconfigure ODK Central Ports

We need to free up ports 80 and 443 for our main Nginx proxy.

1.  Navigate to your ODK Central directory (usually `~/central`).
2.  Stop ODK:
    ```bash
    docker-compose stop
    ```
3.  Edit the `.env` file in the ODK Central directory:
    ```bash
    nano .env
    ```
    Add or define the following variables at the end of the file:
    ```bash
    HTTP_PORT=8080
    HTTPS_PORT=8443
    ```
    *This tells Docker to expose ODK on ports 8080/8443 instead of the default 80/443.*

4.  Recreate the ODK containers to apply changes:
    ```bash
    docker compose down
    docker compose up -d
    ```

---

## Step 3: Configure Host Nginx

1.  Install Nginx on the server (if not installed):
    ```bash
    sudo apt update
    sudo apt install nginx certbot python3-certbot-nginx
    ```

2.  Create a new configuration file `/etc/nginx/sites-available/pmnp_proxy` with the content below.
    *(See `deploy/nginx_host_proxy.conf` for the full file content).*

3.  Enable the site:
    ```bash
    sudo ln -s /etc/nginx/sites-available/pmnp_proxy /etc/nginx/sites-enabled/
    sudo rm /etc/nginx/sites-enabled/default  # Remore default if exists
    sudo nginx -t                             # Test config
    sudo systemctl reload nginx
    ```

4.  Set up SSL (HTTPS) for both domains:
    ```bash
    sudo certbot --nginx -d pmnplana-training.com -d dashboard.pmnplana-training.com
    ```

---

## Architecture Diagram

```
[ Internet ]
      |
      v
[ Host Nginx (Ports 80/443) ]
      |
      +-----> (pmnplana-training.com) -----> [ ODK Docker Container ] (Port 8080)
      |
      +-----> (dashboard.pmnplana-training.com) -> [ Dashboard Node App ] (Port 3000)
```

---

## Step 4: Configure GitHub Webhook (Auto-Deploy)

To enable automatic updates upon pushing to the `main` branch, use the included webhook server.

1.  **Start the Webhook Server**:
    The webhook server listens on port 9000 and triggers `git pull` & `npm run build`.
    ```bash
    pm2 start deploy/webhook-server.js --name webhook-deploy
    pm2 save
    ```

2.  **Configure GitHub Repo**:
    - Go to your repository **Settings** -> **Webhooks**.
    - Click **Add webhook**.
    - **Payload URL**: `http://dashboard.pmnplana-training.com/webhook` (port 9000 is now proxied).
    - **Content type**: `application/json`.
    - **Secret**: Set this to the value of `WEBHOOK_SECRET` in your `.env` file (default: `your-webhook-secret-here`).
    - **Events**: Select **Just the push event**.
    - Click **Add webhook**.

Now, every push to `main` will automatically update and restart the dashboard.

---

## 🔧 Troubleshooting

### Deployment failed: `fatal: could not read Username for 'https://github.com'`

This error happens because the server tries to pull from a private repository but has no credentials stored.

**Solution: Authenticate Git on the Server**

1.  **SSH into your server** and go to the project directory:
    ```bash
    cd /var/www/dashboard.pmnplana-training.com/lana-scripts
    ```

2.  **Configure Git to store credentials**:
    ```bash
    git config credential.helper store
    ```

3.  **Run a manual pull** (this will prompt you for credentials one last time):
    ```bash
    git pull origin main
    ```
    - **Username**: Your GitHub username.
    - **Password**: Your **Personal Access Token** (Classic). *Passwords don't work for Git anymore.*

4.  **Restart the Webhook Server** (to verify):
    ```bash
    pm2 restart webhook-deploy
    ```

*Alternatively, you can set up SSH keys for password-less authentication.*
