'use client';

import {
  Box,
  Grid,
  GridItem,
  Heading,
  Text,
  Card,
  CardBody,
  CardHeader,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  StatArrow,
  SimpleGrid,
  Skeleton,
  VStack,
  HStack,
  Badge,
  Button,
  Icon,
} from '@chakra-ui/react';
import { FiUpload, FiFileText, FiActivity, FiClock } from 'react-icons/fi';
import Link from 'next/link';
import { useOverviewMetrics } from '@/hooks/useMetrics';
import { useStudies } from '@/hooks/useStudies';
import { StudyStatusBadge } from '@/components/studies/StudyStatusBadge';
import { formatDistanceToNow } from '@/lib/utils';

export default function DashboardPage() {
  const { data: metrics, isLoading: metricsLoading } = useOverviewMetrics();
  const { data: recentStudies, isLoading: studiesLoading } = useStudies({ limit: 5 });

  return (
    <Box>
      <HStack justify="space-between" mb={8}>
        <Box>
          <Heading size="lg" color="gray.800">
            Dashboard
          </Heading>
          <Text color="gray.500" mt={1}>
            Welcome to Radiology Copilot
          </Text>
        </Box>
        <Button as={Link} href="/upload" leftIcon={<FiUpload />} colorScheme="teal">
          Upload Study
        </Button>
      </HStack>

      {/* Stats Overview */}
      <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={6} mb={8}>
        <Card>
          <CardBody>
            <Stat>
              <StatLabel color="gray.500">Total Studies</StatLabel>
              {metricsLoading ? (
                <Skeleton height="36px" width="60px" mt={2} />
              ) : (
                <StatNumber color="gray.800">{metrics?.totalStudies || 0}</StatNumber>
              )}
              <StatHelpText>
                <StatArrow type="increase" />
                {metrics?.studiesProcessedToday || 0} today
              </StatHelpText>
            </Stat>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <Stat>
              <StatLabel color="gray.500">Completed</StatLabel>
              {metricsLoading ? (
                <Skeleton height="36px" width="60px" mt={2} />
              ) : (
                <StatNumber color="green.500">
                  {(metrics?.studiesByStatus?.COMPLETED || 0) +
                    (metrics?.studiesByStatus?.REVIEWED || 0)}
                </StatNumber>
              )}
              <StatHelpText>Ready for review</StatHelpText>
            </Stat>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <Stat>
              <StatLabel color="gray.500">Pending</StatLabel>
              {metricsLoading ? (
                <Skeleton height="36px" width="60px" mt={2} />
              ) : (
                <StatNumber color="yellow.500">
                  {(metrics?.studiesByStatus?.PENDING || 0) +
                    (metrics?.studiesByStatus?.PROCESSING || 0)}
                </StatNumber>
              )}
              <StatHelpText>Awaiting processing</StatHelpText>
            </Stat>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <Stat>
              <StatLabel color="gray.500">Avg. Inference Time</StatLabel>
              {metricsLoading ? (
                <Skeleton height="36px" width="80px" mt={2} />
              ) : (
                <StatNumber color="brand.500">
                  {metrics?.averageInferenceTimeMs
                    ? `${(metrics.averageInferenceTimeMs / 1000).toFixed(1)}s`
                    : 'N/A'}
                </StatNumber>
              )}
              <StatHelpText>Per study</StatHelpText>
            </Stat>
          </CardBody>
        </Card>
      </SimpleGrid>

      <Grid templateColumns={{ base: '1fr', lg: '2fr 1fr' }} gap={6}>
        {/* Recent Studies */}
        <GridItem>
          <Card>
            <CardHeader pb={0}>
              <HStack justify="space-between">
                <Heading size="md" color="gray.700">
                  Recent Studies
                </Heading>
                <Button as={Link} href="/studies" variant="ghost" size="sm">
                  View All
                </Button>
              </HStack>
            </CardHeader>
            <CardBody>
              {studiesLoading ? (
                <VStack spacing={4}>
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} height="60px" width="100%" borderRadius="lg" />
                  ))}
                </VStack>
              ) : recentStudies?.data && recentStudies.data.length > 0 ? (
                <VStack spacing={3} align="stretch">
                  {recentStudies.data.map((study) => (
                    <Box
                      key={study.id}
                      as={Link}
                      href={`/studies/${study.id}`}
                      p={4}
                      borderRadius="lg"
                      border="1px solid"
                      borderColor="gray.100"
                      _hover={{ bg: 'gray.50', borderColor: 'brand.200' }}
                      transition="all 0.2s"
                    >
                      <HStack justify="space-between">
                        <VStack align="start" spacing={1}>
                          <HStack>
                            <Icon as={FiFileText} color="gray.400" />
                            <Text fontWeight="500" color="gray.700">
                              {study.patientPseudoId}
                            </Text>
                          </HStack>
                          <HStack spacing={3} color="gray.500" fontSize="sm">
                            <HStack>
                              <Icon as={FiClock} boxSize={3} />
                              <Text>{formatDistanceToNow(new Date(study.createdAt))}</Text>
                            </HStack>
                            <Text>•</Text>
                            <Text>{study.findings?.length || 0} findings</Text>
                          </HStack>
                        </VStack>
                        <StudyStatusBadge status={study.status} />
                      </HStack>
                    </Box>
                  ))}
                </VStack>
              ) : (
                <VStack py={8} color="gray.400">
                  <Icon as={FiActivity} boxSize={12} />
                  <Text>No studies yet</Text>
                  <Button as={Link} href="/upload" size="sm" mt={2}>
                    Upload your first study
                  </Button>
                </VStack>
              )}
            </CardBody>
          </Card>
        </GridItem>

        {/* Quick Actions */}
        <GridItem>
          <Card>
            <CardHeader pb={0}>
              <Heading size="md" color="gray.700">
                Quick Actions
              </Heading>
            </CardHeader>
            <CardBody>
              <VStack spacing={3} align="stretch">
                <Button
                  as={Link}
                  href="/upload"
                  leftIcon={<FiUpload />}
                  justifyContent="flex-start"
                  variant="outline"
                  size="lg"
                >
                  Upload New Study
                </Button>
                <Button
                  as={Link}
                  href="/studies"
                  leftIcon={<FiFileText />}
                  justifyContent="flex-start"
                  variant="outline"
                  size="lg"
                >
                  Browse Studies
                </Button>
                <Button
                  as={Link}
                  href="/metrics"
                  leftIcon={<FiActivity />}
                  justifyContent="flex-start"
                  variant="outline"
                  size="lg"
                >
                  View Metrics
                </Button>
              </VStack>
            </CardBody>
          </Card>

          {/* System Status */}
          <Card mt={6}>
            <CardHeader pb={0}>
              <Heading size="md" color="gray.700">
                System Status
              </Heading>
            </CardHeader>
            <CardBody>
              <VStack align="stretch" spacing={3}>
                <HStack justify="space-between">
                  <Text color="gray.600">API Gateway</Text>
                  <Badge colorScheme="green">Online</Badge>
                </HStack>
                <HStack justify="space-between">
                  <Text color="gray.600">ML Service</Text>
                  <Badge colorScheme="green">Online</Badge>
                </HStack>
                <HStack justify="space-between">
                  <Text color="gray.600">Database</Text>
                  <Badge colorScheme="green">Connected</Badge>
                </HStack>
              </VStack>
            </CardBody>
          </Card>
        </GridItem>
      </Grid>
    </Box>
  );
}
