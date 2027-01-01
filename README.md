<div align="center">

<img src="public/logoLoteamento.png" alt="Loteamento R. Martins" width="260" />

# Loteamento R. Martins

The website and management system of a real estate development in Cocal, Piauí, Brazil.

[![Netlify Status](https://api.netlify.com/api/v1/badges/d65cbdf1-6882-46b5-b228-7fadcbb776d3/deploy-status)](https://loteamentormartins.netlify.app/)
[![Visit the website](https://img.shields.io/badge/Visit_the_website-2f6f2f?style=flat&logo=netlify&logoColor=white)](https://loteamentormartins.netlify.app/)

</div>

## The story behind it

This is the website for one of my old in-person jobs, in the city where I was born, where I worked as an Administrative Assistant.
They didn't pay me to develop it. I made it in my free time, to grow my portfolio and to make my day-to-day serving customers a little easier.

After approximately 2 years working there in person, I moved to another city, which made it impossible to go to the company.
Since I had been able to bring most of the company's systems to the website, I started to work remotely as a Frontend developer (and sometimes as a very beginner Backend one).

Today I still work for the company, doing these two things:

1. **Frontend:** bringing new features and updates, fixing bugs and improving the UX/UI.
2. **Backend:** updating the database and building what the website needs to read and save data.

Sooo, that's all, thanks for reading!

## What it does

| For | What they can do |
| --- | --- |
| **Visitors** | See the lots on the map, check which ones are available, see photos and get in touch |
| **Clients** | Log in and follow their own contract: installments, payments and balance |
| **Sales** | Look up clients, simulate a purchase and reserve lots |
| **Employees** | Register sales and payments, edit contracts, create the contract and settlement receipt PDFs, message late clients on WhatsApp and control the costs |
| **Administrators** | Everything above, plus managing the team's access |

The panel also has a dashboard with charts of what was received, what is late and the profit of each month.

## Technologies used on the app

![Next JS](https://img.shields.io/badge/Next-black?style=for-the-badge&logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/react-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB)
![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/tailwindcss-%2338B2AC.svg?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-3982CE?style=for-the-badge&logo=Prisma&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-%234ea94b.svg?style=for-the-badge&logo=mongodb&logoColor=white)
![Netlify](https://img.shields.io/badge/netlify-%23000000.svg?style=for-the-badge&logo=netlify&logoColor=%2300C7B7)

## How it works

Since version 5, everything lives in this repository: the pages, the server routes and the login.
Before that, the website depended on a [separate API](https://github.com/JVPhoenix/loteamento-api) and on an external login service.

```text
Browser  →  Next.js on Netlify (pages and /api routes)  →  Prisma  →  MongoDB
```

| Folder | What is there |
| --- | --- |
| `src/pages` | The pages, with the panel in `admin` and the server routes in `api` |
| `src/components` | The pieces of the screens |
| `src/context` | The data shared between the pages |
| `src/server` | Login, sessions and database access |
| `src/utils` | The calculations (installments, readjustments, credits) and their tests |
| `prisma` | The database models |

## Running it

You need Node.js 24 and a MongoDB database running as a replica set (MongoDB Atlas already is one).

1. Install the packages: `npm install`
2. Create a `.env` file with the only variable needed:

   ```env
   DATABASE_URL="mongodb+srv://user:password@host/database"
   ```

3. Create the first administrator: `npm run criar-administrador`
4. Start the website: `npm run dev`

| Command | What it does |
| --- | --- |
| `npm test` | Runs the tests |
| `npm run lint` | Checks the code |
| `npm run build` | Builds the version that goes online |

## Deployment

Netlify publishes each branch by itself after a push:

| Branch | Where it goes |
| --- | --- |
| `main` | The [official website](https://loteamentormartins.netlify.app/) |
| `new-features` | A [test version](https://new-features--loteamentormartins.netlify.app/), with its own database and fictitious data |

---

<div align="center">

Made by [João Vitor Oliveira](https://github.com/JVPhoenix)

</div>
