# 📖 BookVault — Book Finder App

A clean, fast book search application powered by the **Open Library API**. Search millions of books, filter by year, sort results, and view detailed information — all with no API key required.

---

## 🚀 How to Run Locally

### Option 1 — Just open the file
1. Download or clone this repository
2. Open `index.html` in any modern browser (Chrome, Firefox, Edge)
3. That's it! No server, no setup, no dependencies.

### Option 2 — Local server (recommended)
```bash
# If you have Python installed:
python3 -m http.server 8080

# Then visit: http://localhost:8080
```

---

## ✨ Features

- 🔍 **Search** millions of books by title, author, or topic
- 📅 **Filter** by publication year range
- 🔡 **Sort** by relevance, newest, oldest, or title A–Z
- 🖼️ **Cover filter** — show only books with cover images
- 📄 **Pagination** — navigate through up to 100 results
- 📖 **Book detail modal** — click any book to see description, subjects, edition count, page count
- 🔗 **Links** directly to Open Library for full book info
- ⚠️ **Error handling** — clear messages for no results, network errors, or API downtime

---

## 🌐 API Used

**Open Library API** — https://openlibrary.org/developers

- Free, open-source, no API key required
- Endpoints used:
  - `GET /search.json?q={query}&limit=100` — search books
  - `GET /works/{id}.json` — fetch book description
  - `https://covers.openlibrary.org/b/id/{cover_id}-M.jpg` — cover images

---

## 🖥️ Deployment Instructions

### Step 1 — Copy files to both web servers

```bash
# Copy to Web01
scp -r ./* ubuntu@<WEB01_IP>:/var/www/html/bookvault/

# Copy to Web02
scp -r ./* ubuntu@<WEB02_IP>:/var/www/html/bookvault/
```

### Step 2 — Set permissions on each server

SSH into each server and run:
```bash
sudo chown -R www-data:www-data /var/www/html/bookvault/
sudo chmod -R 755 /var/www/html/bookvault/
```

### Step 3 — Configure Nginx on each web server

```nginx
server {
    listen 80;
    server_name _;
    root /var/www/html/bookvault;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }
}
```

Reload nginx:
```bash
sudo systemctl reload nginx
```

### Step 4 — Configure the Load Balancer (Lb01)

SSH into Lb01 and edit the nginx config:

```bash
sudo nano /etc/nginx/sites-available/default
```

Add this configuration:

```nginx
upstream bookvault_servers {
    server <WEB01_IP>;
    server <WEB02_IP>;
}

server {
    listen 80;
    server_name _;

    location / {
        proxy_pass http://bookvault_servers;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

Reload nginx:
```bash
sudo nginx -t
sudo systemctl reload nginx
```

### Step 5 — Test the load balancer

Visit `http://<LB01_IP>` in your browser. The load balancer will distribute traffic between Web01 and Web02 automatically.

To verify traffic is balanced, check logs on each server:
```bash
sudo tail -f /var/log/nginx/access.log
```

---

## 🔐 Security Notes

- **No API keys** — Open Library is fully public; nothing sensitive to hide
- No user data is collected or stored
- All API calls are made client-side over HTTPS to openlibrary.org

---

## 📁 File Structure

```
bookvault/
├── index.html     # App structure and layout
├── style.css      # All styling (dark editorial theme)
├── script.js      # API calls, filtering, sorting, rendering
└── README.md      # This file
```

---

## ⚙️ Challenges & Solutions

| Challenge | Solution |
|-----------|----------|
| Open Library returns inconsistent data shapes | Added null checks and fallbacks throughout |
| Cover images sometimes fail to load | Added `onerror` fallback to show 📚 placeholder |
| Book descriptions in different formats (string vs object) | Checked `typeof desc` before rendering |
| Large result sets slow to render | Implemented pagination (20 per page) |

---

## 🙏 Credits

- **[Open Library](https://openlibrary.org)** by Internet Archive — book data and cover images
- **[Google Fonts](https://fonts.google.com)** — Playfair Display & DM Sans
- Built with plain HTML, CSS, and JavaScript — no frameworks
