'use client';

import { Box } from '@chakra-ui/react';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Box minH="100vh" bg="gray.50">
      <Sidebar />
      <Box ml={{ base: 0, md: '280px' }}>
        <TopBar />
        <Box as="main" p={6} pt={20}>
          {children}
        </Box>
      </Box>
    </Box>
  );
}
