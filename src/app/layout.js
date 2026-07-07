import './globals.css';

export const metadata = {
  title: 'Blostem Commission Tool',
  description: 'Versioned commission rate management for NBFCs and Banks',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
