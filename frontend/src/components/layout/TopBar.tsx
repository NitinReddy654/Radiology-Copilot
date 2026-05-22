'use client';

import {
  Box,
  HStack,
  Avatar,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuDivider,
  Text,
  IconButton,
  Badge,
  Icon,
} from '@chakra-ui/react';
import { FiBell, FiSettings, FiLogOut, FiUser } from 'react-icons/fi';

export function TopBar() {
  return (
    <Box
      position="fixed"
      top={0}
      left={{ base: 0, md: '280px' }}
      right={0}
      h="64px"
      bg="white"
      borderBottom="1px solid"
      borderColor="gray.100"
      px={6}
      zIndex={99}
    >
      <HStack h="100%" justify="flex-end" spacing={4}>
        {/* Notifications */}
        <Box position="relative">
          <IconButton
            icon={<FiBell />}
            aria-label="Notifications"
            variant="ghost"
            color="gray.600"
          />
          <Badge
            position="absolute"
            top={1}
            right={1}
            colorScheme="red"
            borderRadius="full"
            minW="18px"
            h="18px"
            fontSize="xs"
          >
            3
          </Badge>
        </Box>

        {/* User Menu */}
        <Menu>
          <MenuButton>
            <HStack spacing={3} cursor="pointer">
              <Box textAlign="right" display={{ base: 'none', sm: 'block' }}>
                <Text fontSize="sm" fontWeight="500" color="gray.700">
                  Clinical Reviewer
                </Text>
                <Text fontSize="xs" color="gray.500">
                  reviewer@example.local
                </Text>
              </Box>
              <Avatar
                size="sm"
                name="Clinical Reviewer"
                bg="brand.500"
                color="white"
              />
            </HStack>
          </MenuButton>
          <MenuList>
            <MenuItem as="a" href="/settings" icon={<FiSettings />}>
              Settings
            </MenuItem>
            <MenuDivider />
            <MenuItem icon={<FiLogOut />} color="red.500">
              Sign Out
            </MenuItem>
          </MenuList>
        </Menu>
      </HStack>
    </Box>
  );
}
