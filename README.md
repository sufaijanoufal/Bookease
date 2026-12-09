# BookEase – Appointment Booking SaaS

BookEase is a multilingual appointment booking SaaS platform designed for service-based businesses. It provides business owners with tools to manage services, staff, schedules, appointments, and subscriptions, while customers can discover businesses and book appointments online.

**Live Demo:** https://bookease-eta.vercel.app

**GitHub:** https://github.com/sufaijanoufal/Bookease

> **Demo Notice:** BookEase is a portfolio project. Moyasar payments are configured for test mode only. No real payments are collected.

## Features

### Business Management
- Business owner dashboard.
- Service creation, editing, and deletion.
- Staff management and activation/deactivation.
- Staff-to-service assignments.
- Staff time-off management.

### Appointment Management
- Appointment management.
- Appointment status tracking.
- Booking conflict prevention.
- Public business booking functionality.

### Subscription Management
- Subscription plans and status management.
- Moyasar payment integration using test mode.
- Server-side payment verification.
- Webhook-based payment confirmation.
- Duplicate payment processing protection.
- Payment history and subscription activity history.

### Multilingual Support
- English and Arabic.
- Right-to-left (RTL) layout support.
- Localized application routes and interface.

## Application Screenshots

### Owner Dashboard
![BookEase Dashboard](docs/screenshots/dashboard.png)

### Service Management
![Service Management](docs/screenshots/services.png)

### Staff Management
![Staff Management](docs/screenshots/staff.png)

### Appointment Management
![Appointment Management](docs/screenshots/appointments.png)

### Subscription Management
![Subscription Management](docs/screenshots/subscription.png)

### Arabic Interface
![Arabic Interface](docs/screenshots/arabic-dashboard.png)

### Customer Booking
![BookEase Customer Booking](docs/screenshots/customer-booking.png)

### Booking Confirmation
![BookEase Booking Confirmation](docs/screenshots/booking-confirmation.png)

## Technology Stack

| Technology | Purpose |
|---|---|
| Next.js 16 | Full-stack application framework |
| React 19 | User interface |
| TypeScript | Type safety |
| Tailwind CSS 4 | Styling |
| Supabase | PostgreSQL database and authentication |
| Supabase SSR | Server-side authentication |
| next-intl | Internationalization |
| React Hook Form | Form management |
| Zod | Data validation |
| Moyasar | Test-mode payment integration |
| Resend | Email delivery integration |
| Vercel | Deployment |

## Architecture and Security

BookEase uses a Next.js application with Supabase as its backend platform.

Important implementation details include:

- Server-side authentication and session handling.
- Supabase Row Level Security (RLS) for data access control.
- Business-scoped data access.
- Server-side payment verification with Moyasar.
- Webhook secret validation.
- Database-level idempotency for subscription activation.
- Validation of payment amount and currency before subscription activation.

## Getting Started

### Prerequisites

- Node.js
- npm
- A Supabase project
- Moyasar test credentials (for payment testing)

### Installation

Clone the repository:

```bash
git clone https://github.com/sufaijanoufal/Bookease.git
cd Bookease
```

Install dependencies:

```bash
npm install
```

Create a `.env.local` file in the project root and configure the required environment variables.

### Environment Variables

Use the variable names required by your application:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=

MOYASAR_SECRET_KEY=
MOYASAR_PUBLISHABLE_KEY=
MOYASAR_WEBHOOK_SECRET=

NEXT_PUBLIC_APP_URL=

RESEND_API_KEY=
```

**Important:**
- Never commit `.env.local` or secret keys to GitHub.
- Never expose `SUPABASE_SECRET_KEY`, `MOYASAR_SECRET_KEY`, or `MOYASAR_WEBHOOK_SECRET` in client-side code.
- Use test credentials for the portfolio deployment.

### Run Locally

Start the development server:

```bash
npm run dev
```

Open http://localhost:3000.

### Production Build

```bash
npm run build
npm run start
```

## Payment Testing

The Moyasar integration is configured for test payments.

The application verifies payment status on the server and uses a protected database function to activate subscriptions only after successful payment verification.

The duplicate webhook processing protection has also been tested.

No real money is collected through the portfolio demo.

## Deployment

The application is deployed using Vercel.

Live application:

https://bookease-eta.vercel.app

## Future Improvements

- Further end-to-end testing.
- Production monitoring and operational improvements.
- Additional booking and business-management enhancements.

## Author

Developed as a full-stack SaaS portfolio project.

GitHub: https://github.com/sufaijanoufal

