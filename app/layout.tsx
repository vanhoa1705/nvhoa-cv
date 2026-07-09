import './globals.css';

export const metadata = {
  title: 'Nguyen Van Hoa - Mini Town CV',
  description: 'Interactive pixel-town portfolio CV built from a reference map.'
};

export default function RootLayout({ children }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
