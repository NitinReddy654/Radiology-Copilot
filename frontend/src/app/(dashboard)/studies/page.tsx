'use client';

import {
  Box,
  Heading,
  Text,
  Card,
  CardBody,
  CardHeader,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  HStack,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Button,
  Skeleton,
  IconButton,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Badge,
} from '@chakra-ui/react';
import { FiSearch, FiMoreVertical, FiEye, FiDownload, FiTrash2 } from 'react-icons/fi';
import Link from 'next/link';
import { useState } from 'react';
import { useStudies } from '@/hooks/useStudies';
import { StudyStatusBadge } from '@/components/studies/StudyStatusBadge';
import { Pagination } from '@/components/common/Pagination';
import { formatDate, formatDistanceToNow } from '@/lib/utils';

export default function StudiesPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string>('');
  const [search, setSearch] = useState('');
  const limit = 10;

  const { data, isLoading, error } = useStudies({
    page,
    limit,
    status: status || undefined,
    patientPseudoId: search || undefined,
  });

  return (
    <Box>
      <Box mb={8}>
        <Heading size="lg" color="gray.800">
          Studies
        </Heading>
        <Text color="gray.500" mt={1}>
          Browse and manage all uploaded studies
        </Text>
      </Box>

      <Card>
        <CardHeader>
          <HStack spacing={4}>
            <InputGroup maxW="300px">
              <InputLeftElement pointerEvents="none">
                <FiSearch color="gray.400" />
              </InputLeftElement>
              <Input
                placeholder="Search by patient ID..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </InputGroup>
            <Select
              placeholder="All statuses"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              maxW="200px"
            >
              <option value="PENDING">Pending</option>
              <option value="PROCESSING">Processing</option>
              <option value="COMPLETED">Completed</option>
              <option value="REVIEWED">Reviewed</option>
              <option value="FAILED">Failed</option>
            </Select>
            <Button as={Link} href="/upload" colorScheme="teal" ml="auto">
              Upload Study
            </Button>
          </HStack>
        </CardHeader>
        <CardBody pt={0}>
          {isLoading ? (
            <Box>
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} height="48px" mb={2} borderRadius="md" />
              ))}
            </Box>
          ) : error ? (
            <Box textAlign="center" py={8} color="red.500">
              <Text>Failed to load studies. Please try again.</Text>
            </Box>
          ) : (
            <>
              <Table variant="simple">
                <Thead>
                  <Tr>
                    <Th>Patient ID</Th>
                    <Th>Study Date</Th>
                    <Th>Status</Th>
                    <Th>Findings</Th>
                    <Th>Report</Th>
                    <Th>Created</Th>
                    <Th></Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {data?.data && data.data.length > 0 ? (
                    data.data.map((study) => (
                      <Tr
                        key={study.id}
                        _hover={{ bg: 'gray.50' }}
                        cursor="pointer"
                        onClick={() => (window.location.href = `/studies/${study.id}`)}
                      >
                        <Td fontWeight="500">{study.patientPseudoId}</Td>
                        <Td color="gray.600">{formatDate(new Date(study.studyDate))}</Td>
                        <Td>
                          <StudyStatusBadge status={study.status} />
                        </Td>
                        <Td>
                          <Badge variant="subtle" colorScheme="gray">
                            {study.findings?.length || 0}
                          </Badge>
                        </Td>
                        <Td>
                          {study.report?.isFinalized ? (
                            <Badge colorScheme="green">Finalized</Badge>
                          ) : study.report ? (
                            <Badge colorScheme="yellow">Draft</Badge>
                          ) : (
                            <Badge variant="subtle">None</Badge>
                          )}
                        </Td>
                        <Td color="gray.500" fontSize="sm">
                          {formatDistanceToNow(new Date(study.createdAt))}
                        </Td>
                        <Td>
                          <Menu>
                            <MenuButton
                              as={IconButton}
                              icon={<FiMoreVertical />}
                              variant="ghost"
                              size="sm"
                              onClick={(e) => e.stopPropagation()}
                            />
                            <MenuList>
                              <MenuItem
                                icon={<FiEye />}
                                as={Link}
                                href={`/studies/${study.id}`}
                              >
                                View Details
                              </MenuItem>
                              <MenuItem icon={<FiDownload />}>Export Report</MenuItem>
                              <MenuItem icon={<FiTrash2 />} color="red.500">
                                Delete
                              </MenuItem>
                            </MenuList>
                          </Menu>
                        </Td>
                      </Tr>
                    ))
                  ) : (
                    <Tr>
                      <Td colSpan={7} textAlign="center" py={8} color="gray.500">
                        No studies found
                      </Td>
                    </Tr>
                  )}
                </Tbody>
              </Table>

              {data?.pagination && data.pagination.totalPages > 1 && (
                <Box mt={4}>
                  <Pagination
                    currentPage={page}
                    totalPages={data.pagination.totalPages}
                    onPageChange={setPage}
                  />
                </Box>
              )}
            </>
          )}
        </CardBody>
      </Card>
    </Box>
  );
}
