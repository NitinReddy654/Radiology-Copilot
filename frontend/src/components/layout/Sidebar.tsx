'use client';

import {
  Box,
  VStack,
  HStack,
  Text,
  Icon,
  Divider,
  useDisclosure,
  Drawer,
  DrawerOverlay,
  DrawerContent,
  DrawerCloseButton,
  DrawerHeader,
  DrawerBody,
  IconButton,
  Image,
} from '@chakra-ui/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  FiHome,
  FiFileText,
  FiUpload,
  FiActivity,
  FiSettings,
  FiMenu,
  FiCpu,
} from 'react-icons/fi';
import type { IconType } from 'react-icons';

interface NavItem {
  label: string;
  href: string;
  icon: IconType;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/', icon: FiHome },
  { label: 'Studies', href: '/studies', icon: FiFileText },
  { label: 'Upload', href: '/upload', icon: FiUpload },
  { label: 'Metrics', href: '/metrics', icon: FiActivity },
];

const bottomNavItems: NavItem[] = [
  { label: 'Settings', href: '/settings', icon: FiSettings },
];

function NavLink({ item, isActive }: { item: NavItem; isActive: boolean }) {
  return (
    <Box
      as={Link}
      href={item.href}
      px={4}
      py={3}
      borderRadius="lg"
      display="flex"
      alignItems="center"
      bg={isActive ? 'brand.50' : 'transparent'}
      color={isActive ? 'brand.600' : 'gray.600'}
      fontWeight={isActive ? '600' : '400'}
      _hover={{
        bg: isActive ? 'brand.50' : 'gray.100',
        color: isActive ? 'brand.600' : 'gray.800',
      }}
      transition="all 0.2s"
    >
      <Icon as={item.icon} boxSize={5} mr={3} />
      <Text fontSize="sm">{item.label}</Text>
    </Box>
  );
}

function SidebarContent() {
  const pathname = usePathname();

  return (
    <VStack h="100%" align="stretch" spacing={0}>
      {/* Logo */}
      <HStack px={6} py={5} spacing={3}>
        <Icon as={FiCpu} boxSize={8} color="brand.500" />
        <Box>
          <Text fontWeight="bold" color="gray.800" lineHeight="1.2">
            Radiology
          </Text>
          <Text fontSize="sm" color="brand.500" fontWeight="600">
            Copilot
          </Text>
        </Box>
      </HStack>

      <Divider />

      {/* Main Navigation */}
      <VStack flex={1} align="stretch" px={3} py={4} spacing={1}>
        {navItems.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            isActive={
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
            }
          />
        ))}
      </VStack>

      <Divider />

      {/* Bottom Navigation */}
      <VStack align="stretch" px={3} py={4} spacing={1}>
        {bottomNavItems.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            isActive={pathname.startsWith(item.href)}
          />
        ))}
      </VStack>
    </VStack>
  );
}

export function Sidebar() {
  const { isOpen, onOpen, onClose } = useDisclosure();

  return (
    <>
      {/* Desktop Sidebar */}
      <Box
        display={{ base: 'none', md: 'block' }}
        position="fixed"
        left={0}
        top={0}
        h="100vh"
        w="280px"
        bg="white"
        borderRight="1px solid"
        borderColor="gray.100"
        zIndex={100}
      >
        <SidebarContent />
      </Box>

      {/* Mobile Menu Button */}
      <IconButton
        display={{ base: 'flex', md: 'none' }}
        position="fixed"
        top={4}
        left={4}
        zIndex={101}
        icon={<FiMenu />}
        aria-label="Open menu"
        onClick={onOpen}
        variant="ghost"
      />

      {/* Mobile Drawer */}
      <Drawer isOpen={isOpen} placement="left" onClose={onClose}>
        <DrawerOverlay />
        <DrawerContent>
          <DrawerCloseButton />
          <DrawerBody p={0}>
            <SidebarContent />
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  );
}
