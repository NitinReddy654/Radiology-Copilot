'use client';

import {
  Box,
  Heading,
  Text,
  VStack,
  HStack,
  Card,
  CardBody,
  CardHeader,
  FormControl,
  FormLabel,
  Switch,
  Select,
  Input,
  Button,
  Divider,
  useColorMode,
  useToast,
  Badge,
  Icon,
  SimpleGrid,
} from '@chakra-ui/react';
import {
  FiUser,
  FiMonitor,
  FiServer,
  FiBell,
  FiShield,
  FiSave,
} from 'react-icons/fi';
import { useState } from 'react';

export default function SettingsPage() {
  const { colorMode, toggleColorMode } = useColorMode();
  const toast = useToast();
  
  const [settings, setSettings] = useState({
    // Display settings
    autoRefresh: true,
    refreshInterval: '30',
    showUncertainty: true,
    confidenceThreshold: '0.5',
    
    // Notification settings
    emailNotifications: true,
    browserNotifications: false,
    notifyOnComplete: true,
    notifyOnError: true,
    
    // User info (read-only for demo)
    userName: 'Clinical Reviewer',
    userEmail: 'reviewer@example.local',
    userRole: 'RADIOLOGIST',
  });

  const handleSave = () => {
    toast({
      title: 'Settings saved',
      description: 'Your preferences have been updated.',
      status: 'success',
      duration: 3000,
      isClosable: true,
    });
  };

  return (
    <Box>
      <VStack align="stretch" spacing={6}>
        {/* Header */}
        <Box>
          <Heading size="lg" color="gray.800">
            Settings
          </Heading>
          <Text color="gray.500" mt={1}>
            Manage your application preferences and account settings
          </Text>
        </Box>

        <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
          {/* User Profile */}
          <Card>
            <CardHeader pb={2}>
              <HStack>
                <Icon as={FiUser} color="brand.500" />
                <Heading size="md">Profile</Heading>
              </HStack>
            </CardHeader>
            <CardBody>
              <VStack spacing={4} align="stretch">
                <FormControl>
                  <FormLabel>Name</FormLabel>
                  <Input value={settings.userName} isReadOnly bg="gray.50" />
                </FormControl>
                <FormControl>
                  <FormLabel>Email</FormLabel>
                  <Input value={settings.userEmail} isReadOnly bg="gray.50" />
                </FormControl>
                <FormControl>
                  <FormLabel>Role</FormLabel>
                  <HStack>
                    <Input value={settings.userRole} isReadOnly bg="gray.50" />
                    <Badge colorScheme="blue" fontSize="sm" px={2} py={1}>
                      {settings.userRole}
                    </Badge>
                  </HStack>
                </FormControl>
                <Text fontSize="sm" color="gray.500">
                  Profile information is managed by your administrator.
                </Text>
              </VStack>
            </CardBody>
          </Card>

          {/* Display Settings */}
          <Card>
            <CardHeader pb={2}>
              <HStack>
                <Icon as={FiMonitor} color="brand.500" />
                <Heading size="md">Display</Heading>
              </HStack>
            </CardHeader>
            <CardBody>
              <VStack spacing={4} align="stretch">
                <FormControl display="flex" alignItems="center" justifyContent="space-between">
                  <FormLabel mb={0}>Auto-refresh studies list</FormLabel>
                  <Switch
                    isChecked={settings.autoRefresh}
                    onChange={(e) => setSettings({ ...settings, autoRefresh: e.target.checked })}
                    colorScheme="brand"
                  />
                </FormControl>
                
                <FormControl>
                  <FormLabel>Refresh interval (seconds)</FormLabel>
                  <Select
                    value={settings.refreshInterval}
                    onChange={(e) => setSettings({ ...settings, refreshInterval: e.target.value })}
                    isDisabled={!settings.autoRefresh}
                  >
                    <option value="10">10 seconds</option>
                    <option value="30">30 seconds</option>
                    <option value="60">1 minute</option>
                    <option value="300">5 minutes</option>
                  </Select>
                </FormControl>

                <FormControl display="flex" alignItems="center" justifyContent="space-between">
                  <FormLabel mb={0}>Show uncertainty intervals</FormLabel>
                  <Switch
                    isChecked={settings.showUncertainty}
                    onChange={(e) => setSettings({ ...settings, showUncertainty: e.target.checked })}
                    colorScheme="brand"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel>Confidence threshold for positive findings</FormLabel>
                  <Select
                    value={settings.confidenceThreshold}
                    onChange={(e) => setSettings({ ...settings, confidenceThreshold: e.target.value })}
                  >
                    <option value="0.3">30% (Sensitive)</option>
                    <option value="0.5">50% (Balanced)</option>
                    <option value="0.7">70% (Specific)</option>
                    <option value="0.9">90% (Very Specific)</option>
                  </Select>
                </FormControl>
              </VStack>
            </CardBody>
          </Card>

          {/* Notification Settings */}
          <Card>
            <CardHeader pb={2}>
              <HStack>
                <Icon as={FiBell} color="brand.500" />
                <Heading size="md">Notifications</Heading>
              </HStack>
            </CardHeader>
            <CardBody>
              <VStack spacing={4} align="stretch">
                <FormControl display="flex" alignItems="center" justifyContent="space-between">
                  <FormLabel mb={0}>Email notifications</FormLabel>
                  <Switch
                    isChecked={settings.emailNotifications}
                    onChange={(e) => setSettings({ ...settings, emailNotifications: e.target.checked })}
                    colorScheme="brand"
                  />
                </FormControl>

                <FormControl display="flex" alignItems="center" justifyContent="space-between">
                  <FormLabel mb={0}>Browser notifications</FormLabel>
                  <Switch
                    isChecked={settings.browserNotifications}
                    onChange={(e) => setSettings({ ...settings, browserNotifications: e.target.checked })}
                    colorScheme="brand"
                  />
                </FormControl>

                <Divider />

                <FormControl display="flex" alignItems="center" justifyContent="space-between">
                  <FormLabel mb={0}>Notify when analysis completes</FormLabel>
                  <Switch
                    isChecked={settings.notifyOnComplete}
                    onChange={(e) => setSettings({ ...settings, notifyOnComplete: e.target.checked })}
                    colorScheme="brand"
                  />
                </FormControl>

                <FormControl display="flex" alignItems="center" justifyContent="space-between">
                  <FormLabel mb={0}>Notify on errors</FormLabel>
                  <Switch
                    isChecked={settings.notifyOnError}
                    onChange={(e) => setSettings({ ...settings, notifyOnError: e.target.checked })}
                    colorScheme="brand"
                  />
                </FormControl>
              </VStack>
            </CardBody>
          </Card>

          {/* System Info */}
          <Card>
            <CardHeader pb={2}>
              <HStack>
                <Icon as={FiServer} color="brand.500" />
                <Heading size="md">System Information</Heading>
              </HStack>
            </CardHeader>
            <CardBody>
              <VStack spacing={3} align="stretch">
                <HStack justify="space-between">
                  <Text color="gray.600">Backend API</Text>
                  <Badge colorScheme="green">Connected</Badge>
                </HStack>
                <HStack justify="space-between">
                  <Text color="gray.600">ML Service</Text>
                  <Badge colorScheme="green">Healthy</Badge>
                </HStack>
                <HStack justify="space-between">
                  <Text color="gray.600">Database</Text>
                  <Badge colorScheme="green">Connected</Badge>
                </HStack>
                <Divider />
                <HStack justify="space-between">
                  <Text color="gray.600">Model Version</Text>
                  <Text fontWeight="medium">1.0.0</Text>
                </HStack>
                <HStack justify="space-between">
                  <Text color="gray.600">GPU</Text>
                  <Text fontWeight="medium">NVIDIA GTX 1650</Text>
                </HStack>
                <HStack justify="space-between">
                  <Text color="gray.600">App Version</Text>
                  <Text fontWeight="medium">0.1.0</Text>
                </HStack>
              </VStack>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* Save Button */}
        <Box>
          <Button
            leftIcon={<FiSave />}
            colorScheme="brand"
            size="lg"
            onClick={handleSave}
          >
            Save Settings
          </Button>
        </Box>

        {/* Disclaimer */}
        <Card bg="blue.50" borderColor="blue.200">
          <CardBody>
            <HStack align="start" spacing={3}>
              <Icon as={FiShield} color="blue.500" boxSize={5} mt={0.5} />
              <Box>
                <Text fontWeight="medium" color="blue.800">
                  Research & Educational Use Only
                </Text>
                <Text fontSize="sm" color="blue.700" mt={1}>
                  This system is intended for research and educational purposes only. 
                  It should not be used for actual clinical diagnosis or treatment decisions. 
                  All AI predictions require review by qualified medical professionals.
                </Text>
              </Box>
            </HStack>
          </CardBody>
        </Card>
      </VStack>
    </Box>
  );
}
