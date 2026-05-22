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
  HStack,
  VStack,
  Button,
  Skeleton,
  Divider,
  Badge,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  Switch,
  FormControl,
  FormLabel,
  Textarea,
  useToast,
  Icon,
  IconButton,
} from '@chakra-ui/react';
import { FiArrowLeft, FiSave, FiDownload, FiCheck, FiCopy } from 'react-icons/fi';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, useEffect } from 'react';
import { useStudy, useUpdateReport } from '@/hooks/useStudies';
import { StudyStatusBadge } from '@/components/studies/StudyStatusBadge';
import { FindingsList } from '@/components/studies/FindingsList';
import { DicomViewer } from '@/components/viewer/DicomViewer';
import { formatDate } from '@/lib/utils';

export default function StudyDetailPage() {
  const params = useParams();
  const studyId = params.id as string;
  const toast = useToast();

  const { data: study, isLoading, error } = useStudy(studyId);
  const updateReport = useUpdateReport();

  const [showSaliency, setShowSaliency] = useState(false);
  const [reportText, setReportText] = useState('');
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    if (study?.report) {
      setReportText(study.report.finalText || study.report.draftText || '');
    }
  }, [study]);

  const handleSaveReport = async (finalize = false) => {
    if (!study) return;

    try {
      await updateReport.mutateAsync({
        studyId: study.id,
        finalText: reportText,
        isFinalized: finalize,
      });

      setIsDirty(false);
      toast({
        title: finalize ? 'Report finalized' : 'Report saved',
        status: 'success',
        duration: 3000,
      });
    } catch (err) {
      toast({
        title: 'Failed to save report',
        description: 'Please try again',
        status: 'error',
        duration: 5000,
      });
    }
  };

  const handleCopyReport = () => {
    navigator.clipboard.writeText(reportText);
    toast({
      title: 'Report copied to clipboard',
      status: 'success',
      duration: 2000,
    });
  };

  const handleExportPDF = () => {
    // Implement PDF export
    toast({
      title: 'Exporting PDF...',
      status: 'info',
      duration: 2000,
    });
  };

  if (isLoading) {
    return (
      <Box>
        <Skeleton height="40px" width="200px" mb={6} />
        <Grid templateColumns={{ base: '1fr', lg: '1fr 400px' }} gap={6}>
          <Skeleton height="500px" borderRadius="xl" />
          <VStack spacing={4}>
            <Skeleton height="200px" width="100%" borderRadius="xl" />
            <Skeleton height="300px" width="100%" borderRadius="xl" />
          </VStack>
        </Grid>
      </Box>
    );
  }

  if (error || !study) {
    return (
      <Box textAlign="center" py={12}>
        <Heading size="md" color="red.500" mb={4}>
          Study not found
        </Heading>
        <Button as={Link} href="/studies" leftIcon={<FiArrowLeft />}>
          Back to Studies
        </Button>
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <HStack justify="space-between" mb={6}>
        <HStack>
          <IconButton
            as={Link}
            href="/studies"
            icon={<FiArrowLeft />}
            aria-label="Back"
            variant="ghost"
          />
          <Box>
            <HStack>
              <Heading size="lg" color="gray.800">
                {study.patientPseudoId}
              </Heading>
              <StudyStatusBadge status={study.status} />
            </HStack>
            <Text color="gray.500" fontSize="sm">
              Study Date: {formatDate(new Date(study.studyDate))}
              {study.accessionNumber && ` • Accession: ${study.accessionNumber}`}
            </Text>
          </Box>
        </HStack>
        <HStack>
          <Button
            leftIcon={<FiCopy />}
            variant="outline"
            onClick={handleCopyReport}
            isDisabled={!reportText}
          >
            Copy Report
          </Button>
          <Button leftIcon={<FiDownload />} variant="outline" onClick={handleExportPDF}>
            Export PDF
          </Button>
        </HStack>
      </HStack>

      <Grid templateColumns={{ base: '1fr', lg: '1fr 420px' }} gap={6}>
        {/* Main Viewer */}
        <GridItem>
          <Card h="100%">
            <CardHeader pb={0}>
              <HStack justify="space-between">
                <Heading size="md" color="gray.700">
                  Image Viewer
                </Heading>
                <FormControl display="flex" alignItems="center" w="auto">
                  <FormLabel htmlFor="saliency-toggle" mb={0} mr={2} fontSize="sm">
                    Show Saliency
                  </FormLabel>
                  <Switch
                    id="saliency-toggle"
                    isChecked={showSaliency}
                    onChange={(e) => setShowSaliency(e.target.checked)}
                    colorScheme="teal"
                  />
                </FormControl>
              </HStack>
            </CardHeader>
            <CardBody>
              <DicomViewer
                imagePath={study.originalFilePath}
                saliencyMaps={showSaliency ? study.saliencyMaps : undefined}
              />
            </CardBody>
          </Card>
        </GridItem>

        {/* Side Panel */}
        <GridItem>
          <VStack spacing={4} align="stretch">
            {/* Study Info */}
            <Card>
              <CardHeader pb={2}>
                <Heading size="sm" color="gray.700">
                  Study Information
                </Heading>
              </CardHeader>
              <CardBody pt={0}>
                <VStack align="stretch" spacing={2} fontSize="sm">
                  <HStack justify="space-between">
                    <Text color="gray.500">Modality</Text>
                    <Text fontWeight="500">{study.modality}</Text>
                  </HStack>
                  <HStack justify="space-between">
                    <Text color="gray.500">Body Part</Text>
                    <Text fontWeight="500">{study.bodyPart}</Text>
                  </HStack>
                  <HStack justify="space-between">
                    <Text color="gray.500">File Type</Text>
                    <Text fontWeight="500">{study.fileType}</Text>
                  </HStack>
                  {study.inferenceTimeMs && (
                    <HStack justify="space-between">
                      <Text color="gray.500">Inference Time</Text>
                      <Text fontWeight="500">{(study.inferenceTimeMs / 1000).toFixed(2)}s</Text>
                    </HStack>
                  )}
                </VStack>
              </CardBody>
            </Card>

            {/* Findings & Report Tabs */}
            <Card flex={1}>
              <Tabs colorScheme="teal" size="sm">
                <TabList px={4} pt={4}>
                  <Tab>
                    Findings
                    {study.findings && study.findings.length > 0 && (
                      <Badge ml={2} colorScheme="teal" borderRadius="full">
                        {study.findings.length}
                      </Badge>
                    )}
                  </Tab>
                  <Tab>Report</Tab>
                </TabList>
                <TabPanels>
                  <TabPanel>
                    <FindingsList findings={study.findings || []} />
                  </TabPanel>
                  <TabPanel>
                    <VStack align="stretch" spacing={4}>
                      <Textarea
                        value={reportText}
                        onChange={(e) => {
                          setReportText(e.target.value);
                          setIsDirty(true);
                        }}
                        minH="300px"
                        placeholder="Enter or edit the radiology report..."
                        fontSize="sm"
                        resize="vertical"
                      />
                      <HStack justify="flex-end">
                        <Button
                          size="sm"
                          leftIcon={<FiSave />}
                          variant="outline"
                          onClick={() => handleSaveReport(false)}
                          isLoading={updateReport.isPending}
                          isDisabled={!isDirty}
                        >
                          Save Draft
                        </Button>
                        <Button
                          size="sm"
                          leftIcon={<FiCheck />}
                          colorScheme="green"
                          onClick={() => handleSaveReport(true)}
                          isLoading={updateReport.isPending}
                          isDisabled={study.report?.isFinalized}
                        >
                          {study.report?.isFinalized ? 'Finalized' : 'Finalize'}
                        </Button>
                      </HStack>
                      {study.report?.isFinalized && (
                        <Badge colorScheme="green" alignSelf="flex-start">
                          ✓ Report finalized on{' '}
                          {formatDate(new Date(study.report.finalizedAt!))}
                        </Badge>
                      )}
                    </VStack>
                  </TabPanel>
                </TabPanels>
              </Tabs>
            </Card>
          </VStack>
        </GridItem>
      </Grid>
    </Box>
  );
}
