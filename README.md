# MissingSchool Platform

A simple social platform built with **React + Vite** and **Laravel 12**.

## Features
- Register and log in
- Publish text posts, announcements, photos and videos
- Like and comment on posts
- Share a post using the browser share sheet or copyable URL
- Admin role: publish posts/announcements and delete any post
- Users can delete their own posts
- Responsive feed and basic admin badge

## Requirements
- PHP 8.2+, Composer, Node.js 20+, npm
- MySQL or SQLite

## 1. Backend setup
```powershell
cd backend
Copy-Item .env.example .env
composer install
php artisan key:generate
```
Configure your database in `backend/.env`. For SQLite, create the file:
```powershell
New-Item -ItemType File database/database.sqlite
```
Then set:
```env
DB_CONNECTION=sqlite
DB_DATABASE=database/database.sqlite
```
Run:
```powershell
php artisan migrate --seed
php artisan storage:link
php artisan serve
```
The API runs at `http://127.0.0.1:8000`.

**Default admin account**
- Email: `admin@missingschool.test`
- Password: `password`
Change this password immediately after first login. The seeder creates this account only if it does not already exist.

## 2. Frontend setup
Open another terminal:
```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```
Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

## Notes
- Uploaded media is stored in Laravel's `storage/app/public` disk.
- The frontend expects the Laravel API at `http://127.0.0.1:8000/api`.
- This is a starter platform. Before public deployment, configure HTTPS, a strong admin password, backups, upload limits, moderation/reporting, and production storage.
