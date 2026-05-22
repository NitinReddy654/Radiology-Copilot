'use client';

import {
  Box,
  Heading,
  Text,
  Card,
  CardBody,
  CardHeader,
  VStack,
  Progress,
  useToast,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Button,
  Icon,
  HStack,
} from '@chakra-ui/react';
import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { FiUploadCloud, FiFile, FiCheck, FiX } from 'react-icons/fi';
import { useRouter } from 'next/navigation';
import { useUploadStudy } from '@/hooks/useStudies';

export default function UploadPage() {
  const router = useRouter();
  const toast = useToast();
  const uploadStudy = useUploadStudy();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>(
    'idle'
  );

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      setSelectedFile(acceptedFiles[0]);
      setUploadStatus('idle');
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/dicom': ['.dcm', '.dicom'],
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg'],
    },
    maxFiles: 1,
    maxSize: 100 * 1024 * 1024, // 100MB
  });

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploadStatus('uploading');
    setUploadProgress(0);

    // Simulate progress (in real implementation, use axios onUploadProgress)
    const progressInterval = setInterval(() => {
      setUploadProgress((prev) => Math.min(prev + 10, 90));
    }, 200);

    try {
      const result = await uploadStudy.mutateAsync({
        file: selectedFile,
        patientPseudoId: `PATIENT_${Date.now()}`,
      });

      clearInterval(progressInterval);
      setUploadProgress(100);
      setUploadStatus('success');

      toast({
        title: 'Study uploaded successfully',
        description: 'Processing has started. You will be redirected shortly.',
        status: 'success',
        duration: 3000,
      });

      // Redirect to the study page
      setTimeout(() => {
        router.push(`/studies/${result.data.id}`);
      }, 2000);
    } catch (err) {
      clearInterval(progressInterval);
      setUploadStatus('error');
      toast({
        title: 'Upload failed',
        description: 'Please try again or contact support.',
        status: 'error',
        duration: 5000,
      });
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setUploadProgress(0);
    setUploadStatus('idle');
  };

  return (
    <Box maxW="800px" mx="auto">
      <Box mb={8}>
        <Heading size="lg" color="gray.800">
          Upload Study
        </Heading>
        <Text color="gray.500" mt={1}>
          Upload a chest X-ray for AI-powered analysis
        </Text>
      </Box>

      <Card>
        <CardBody>
          <VStack spacing={6}>
            {/* Dropzone */}
            <Box
              {...getRootProps()}
              w="100%"
              p={10}
              borderRadius="xl"
              border="2px dashed"
              borderColor={isDragActive ? 'brand.400' : 'gray.200'}
              bg={isDragActive ? 'brand.50' : 'gray.50'}
              cursor="pointer"
              transition="all 0.2s"
              _hover={{ borderColor: 'brand.300', bg: 'brand.50' }}
            >
              <input {...getInputProps()} />
              <VStack spacing={4}>
                <Icon
                  as={FiUploadCloud}
                  boxSize={16}
                  color={isDragActive ? 'brand.500' : 'gray.400'}
                />
                <VStack spacing={1}>
                  <Text
                    fontSize="lg"
                    fontWeight="500"
                    color={isDragActive ? 'brand.600' : 'gray.600'}
                  >
                    {isDragActive ? 'Drop the file here' : 'Drag & drop a file here'}
                  </Text>
                  <Text color="gray.500" fontSize="sm">
                    or click to browse
                  </Text>
                </VStack>
                <Text color="gray.400" fontSize="xs">
                  Supported formats: DICOM (.dcm), PNG, JPEG • Max size: 100MB
                </Text>
              </VStack>
            </Box>

            {/* Selected File */}
            {selectedFile && (
              <Card w="100%" variant="outline">
                <CardBody>
                  <HStack justify="space-between">
                    <HStack spacing={4}>
                      <Icon as={FiFile} boxSize={8} color="brand.500" />
                      <VStack align="start" spacing={0}>
                        <Text fontWeight="500">{selectedFile.name}</Text>
                        <Text fontSize="sm" color="gray.500">
                          {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                        </Text>
                      </VStack>
                    </HStack>
                    {uploadStatus === 'idle' && (
                      <Button variant="ghost" size="sm" onClick={handleReset}>
                        <Icon as={FiX} />
                      </Button>
                    )}
                    {uploadStatus === 'success' && <Icon as={FiCheck} color="green.500" boxSize={6} />}
                  </HStack>

                  {uploadStatus === 'uploading' && (
                    <Box mt={4}>
                      <Progress
                        value={uploadProgress}
                        colorScheme="teal"
                        borderRadius="full"
                        size="sm"
                      />
                      <Text fontSize="xs" color="gray.500" mt={1} textAlign="center">
                        Uploading... {uploadProgress}%
                      </Text>
                    </Box>
                  )}
                </CardBody>
              </Card>
            )}

            {/* Status Alerts */}
            {uploadStatus === 'success' && (
              <Alert status="success" borderRadius="lg">
                <AlertIcon />
                <Box>
                  <AlertTitle>Upload Complete!</AlertTitle>
                  <AlertDescription>
                    Your study is being processed. Redirecting to results...
                  </AlertDescription>
                </Box>
              </Alert>
            )}

            {uploadStatus === 'error' && (
              <Alert status="error" borderRadius="lg">
                <AlertIcon />
                <Box flex="1">
                  <AlertTitle>Upload Failed</AlertTitle>
                  <AlertDescription>
                    There was an error uploading your file. Please try again.
                  </AlertDescription>
                </Box>
                <Button size="sm" onClick={handleReset}>
                  Try Again
                </Button>
              </Alert>
            )}

            {/* Upload Button */}
            {selectedFile && uploadStatus === 'idle' && (
              <Button
                colorScheme="teal"
                size="lg"
                w="100%"
                onClick={handleUpload}
                isLoading={uploadStudy.isPending}
              >
                Upload and Analyze
              </Button>
            )}
          </VStack>
        </CardBody>
      </Card>

      {/* Information */}
      <Card mt={6}>
        <CardHeader pb={0}>
          <Heading size="sm" color="gray.700">
            What happens after upload?
          </Heading>
        </CardHeader>
        <CardBody>
          <VStack align="start" spacing={3} color="gray.600" fontSize="sm">
            <HStack align="start">
              <Text fontWeight="bold" color="brand.500">
                1.
              </Text>
              <Text>Your image is securely uploaded to our server.</Text>
            </HStack>
            <HStack align="start">
              <Text fontWeight="bold" color="brand.500">
                2.
              </Text>
              <Text>
                Our AI model analyzes the chest X-ray for common findings (cardiomegaly,
                effusion, pneumonia, etc.).
              </Text>
            </HStack>
            <HStack align="start">
              <Text fontWeight="bold" color="brand.500">
                3.
              </Text>
              <Text>
                Saliency maps are generated to highlight areas of interest.
              </Text>
            </HStack>
            <HStack align="start">
              <Text fontWeight="bold" color="brand.500">
                4.
              </Text>
              <Text>A draft radiology report is created for your review and editing.</Text>
            </HStack>
          </VStack>
        </CardBody>
      </Card>
    </Box>
  );
}
