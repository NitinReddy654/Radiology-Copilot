'use client';

import {
  Box,
  VStack,
  HStack,
  Text,
  Progress,
  Tooltip,
  Badge,
} from '@chakra-ui/react';

export interface Finding {
  id: string;
  label: string;
  probability: number;
  uncertaintyLow: number;
  uncertaintyHigh: number;
  isPositive: boolean;
}

interface FindingsListProps {
  findings: Finding[];
}

function UncertaintyBar({
  probability,
  uncertaintyLow,
  uncertaintyHigh,
}: {
  probability: number;
  uncertaintyLow: number;
  uncertaintyHigh: number;
}) {
  const probPercent = probability * 100;
  const lowPercent = uncertaintyLow * 100;
  const highPercent = uncertaintyHigh * 100;
  const confidenceWidth = highPercent - lowPercent;

  // Determine color based on probability
  const getColorScheme = () => {
    if (probability >= 0.7) return 'red';
    if (probability >= 0.5) return 'orange';
    if (probability >= 0.3) return 'yellow';
    return 'green';
  };

  return (
    <Box position="relative" h="8px" bg="gray.100" borderRadius="full" overflow="hidden">
      {/* Confidence interval background */}
      <Box
        position="absolute"
        left={`${lowPercent}%`}
        width={`${confidenceWidth}%`}
        h="100%"
        bg={`${getColorScheme()}.100`}
      />
      {/* Probability marker */}
      <Box
        position="absolute"
        left={`${probPercent}%`}
        transform="translateX(-50%)"
        w="3px"
        h="100%"
        bg={`${getColorScheme()}.500`}
        borderRadius="full"
      />
    </Box>
  );
}

export function FindingsList({ findings }: FindingsListProps) {
  if (!findings || findings.length === 0) {
    return (
      <Box textAlign="center" py={8} color="gray.500">
        <Text>No findings available</Text>
      </Box>
    );
  }

  // Sort findings by probability (highest first)
  const sortedFindings = [...findings].sort((a, b) => b.probability - a.probability);

  return (
    <VStack align="stretch" spacing={4}>
      {sortedFindings.map((finding) => (
        <Box
          key={finding.id}
          p={3}
          borderRadius="lg"
          bg={finding.isPositive ? 'red.50' : 'gray.50'}
          border="1px solid"
          borderColor={finding.isPositive ? 'red.100' : 'gray.100'}
        >
          <HStack justify="space-between" mb={2}>
            <HStack>
              <Text fontWeight="500" fontSize="sm" color="gray.700">
                {finding.label}
              </Text>
              {finding.isPositive && (
                <Badge colorScheme="red" size="sm">
                  Positive
                </Badge>
              )}
            </HStack>
            <Tooltip
              label={`Confidence: ${(finding.uncertaintyLow * 100).toFixed(0)}% - ${(finding.uncertaintyHigh * 100).toFixed(0)}%`}
              placement="top"
            >
              <Text fontSize="sm" fontWeight="600" color={finding.isPositive ? 'red.600' : 'gray.600'}>
                {(finding.probability * 100).toFixed(1)}%
              </Text>
            </Tooltip>
          </HStack>
          <UncertaintyBar
            probability={finding.probability}
            uncertaintyLow={finding.uncertaintyLow}
            uncertaintyHigh={finding.uncertaintyHigh}
          />
          <HStack justify="space-between" mt={1}>
            <Text fontSize="xs" color="gray.400">
              {(finding.uncertaintyLow * 100).toFixed(0)}%
            </Text>
            <Text fontSize="xs" color="gray.400">
              {(finding.uncertaintyHigh * 100).toFixed(0)}%
            </Text>
          </HStack>
        </Box>
      ))}
    </VStack>
  );
}
