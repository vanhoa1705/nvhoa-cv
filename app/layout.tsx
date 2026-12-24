import './globals.css';

export const metadata = {
  title: 'Nguyen Van Hoa - Village CV',
  description: 'Interactive CV of Nguyen Van Hoa: walk through a 3D old Vietnamese village, or open any section straight from the menu.'
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
