'use client';

import {
  Box,
  Heading,
  Text,
  Card,
  CardBody,
  CardHeader,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Progress,
  Skeleton,
} from '@chakra-ui/react';
import { useOverviewMetrics, useFindingsDistribution, usePerformanceMetrics } from '@/hooks/useMetrics';

export default function MetricsPage() {
  const { data: overview, isLoading: overviewLoading } = useOverviewMetrics();
  const { data: findings, isLoading: findingsLoading } = useFindingsDistribution();
  const { data: performance, isLoading: perfLoading } = usePerformanceMetrics();

  return (
    <Box>
      <Box mb={8}>
        <Heading size="lg" color="gray.800">
          Model Metrics
        </Heading>
        <Text color="gray.500" mt={1}>
          Monitor system performance and model statistics
        </Text>
      </Box>

      {/* Overview Stats */}
      <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={6} mb={8}>
        <Card>
          <CardBody>
            <Stat>
              <StatLabel color="gray.500">Total Inferences</StatLabel>
              {perfLoading ? (
                <Skeleton height="36px" width="60px" mt={2} />
              ) : (
                <StatNumber color="gray.800">{performance?.totalInferences || 0}</StatNumber>
              )}
            </Stat>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <Stat>
              <StatLabel color="gray.500">Success Rate</StatLabel>
              {perfLoading ? (
                <Skeleton height="36px" width="60px" mt={2} />
              ) : (
                <StatNumber color="green.500">
                  {performance?.successRate ? `${(performance.successRate * 100).toFixed(1)}%` : 'N/A'}
                </StatNumber>
              )}
            </Stat>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <Stat>
              <StatLabel color="gray.500">Avg Inference Time</StatLabel>
              {perfLoading ? (
                <Skeleton height="36px" width="80px" mt={2} />
              ) : (
                <StatNumber color="brand.500">
                  {performance?.averageInferenceTimeMs
                    ? `${(performance.averageInferenceTimeMs / 1000).toFixed(2)}s`
                    : 'N/A'}
                </StatNumber>
              )}
            </Stat>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <Stat>
              <StatLabel color="gray.500">This Week</StatLabel>
              {overviewLoading ? (
                <Skeleton height="36px" width="60px" mt={2} />
              ) : (
                <StatNumber color="gray.800">
                  {overview?.studiesProcessedThisWeek || 0}
                </StatNumber>
              )}
              <StatHelpText>studies processed</StatHelpText>
            </Stat>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Findings Distribution */}
      <Card mb={6}>
        <CardHeader>
          <Heading size="md" color="gray.700">
            Findings Distribution
          </Heading>
        </CardHeader>
        <CardBody>
          {findingsLoading ? (
            <Box>
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} height="40px" mb={2} borderRadius="md" />
              ))}
            </Box>
          ) : findings && findings.length > 0 ? (
            <Table variant="simple" size="sm">
              <Thead>
                <Tr>
                  <Th>Finding</Th>
                  <Th isNumeric>Total</Th>
                  <Th isNumeric>Positive</Th>
                  <Th>Positive Rate</Th>
                  <Th isNumeric>Avg Probability</Th>
                </Tr>
              </Thead>
              <Tbody>
                {findings.map((finding) => {
                  const positiveRate = finding.totalCount > 0
                    ? (finding.positiveCount / finding.totalCount) * 100
                    : 0;
                  return (
                    <Tr key={finding.label}>
                      <Td fontWeight="500">{finding.label}</Td>
                      <Td isNumeric>{finding.totalCount}</Td>
                      <Td isNumeric color="green.600">{finding.positiveCount}</Td>
                      <Td>
                        <Box w="100px">
                          <Progress
                            value={positiveRate}
                            size="sm"
                            colorScheme={positiveRate > 50 ? 'red' : positiveRate > 25 ? 'yellow' : 'green'}
                            borderRadius="full"
                          />
                          <Text fontSize="xs" color="gray.500" mt={1}>
                            {positiveRate.toFixed(1)}%
                          </Text>
                        </Box>
                      </Td>
                      <Td isNumeric>{(finding.averageProbability * 100).toFixed(1)}%</Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          ) : (
            <Text color="gray.500" textAlign="center" py={8}>
              No findings data available
            </Text>
          )}
        </CardBody>
      </Card>

      {/* Performance Details */}
      <Card>
        <CardHeader>
          <Heading size="md" color="gray.700">
            Performance Details
          </Heading>
        </CardHeader>
        <CardBody>
          {perfLoading ? (
            <Skeleton height="100px" borderRadius="md" />
          ) : (
            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6}>
              <Box>
                <Text color="gray.500" fontSize="sm">Minimum Inference Time</Text>
                <Text fontSize="2xl" fontWeight="bold" color="green.500">
                  {performance?.minInferenceTimeMs
                    ? `${(performance.minInferenceTimeMs / 1000).toFixed(2)}s`
                    : 'N/A'}
                </Text>
              </Box>
              <Box>
                <Text color="gray.500" fontSize="sm">Average Inference Time</Text>
                <Text fontSize="2xl" fontWeight="bold" color="brand.500">
                  {performance?.averageInferenceTimeMs
                    ? `${(performance.averageInferenceTimeMs / 1000).toFixed(2)}s`
                    : 'N/A'}
                </Text>
              </Box>
              <Box>
                <Text color="gray.500" fontSize="sm">Maximum Inference Time</Text>
                <Text fontSize="2xl" fontWeight="bold" color="orange.500">
                  {performance?.maxInferenceTimeMs
                    ? `${(performance.maxInferenceTimeMs / 1000).toFixed(2)}s`
                    : 'N/A'}
                </Text>
              </Box>
            </SimpleGrid>
          )}
        </CardBody>
      </Card>
    </Box>
  );
}
