'use client';

import { Box, Center, Text, Spinner, Image } from '@chakra-ui/react';
import { useEffect, useRef, useState } from 'react';

interface SaliencyMap {
  id: string;
  findingLabel: string;
  filePath: string;
}

interface DicomViewerProps {
  imagePath: string;
  saliencyMaps?: SaliencyMap[];
}

export function DicomViewer({ imagePath, saliencyMaps }: DicomViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  useEffect(() => {
    // For now, we'll use a simple image display
    // In production, this would integrate with Cornerstone.js for DICOM viewing
    const loadImage = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Construct the image URL from the storage path
        const storageUrl = process.env.NEXT_PUBLIC_STORAGE_URL || 'http://localhost:4000/storage';
        
        // Handle Windows backslashes and normalize path
        const cleanPath = imagePath.replace(/\\/g, '/');
        
        // For DICOM files, the ML service should convert to viewable format
        // For regular images, we can display directly
        const isDicom = imagePath.toLowerCase().endsWith('.dcm') || 
                       imagePath.toLowerCase().endsWith('.dicom');
        
        if (isDicom) {
          // In a real implementation, we'd use Cornerstone.js here
          // For demo, show a placeholder
          setImageUrl(null);
        } else {
          setImageUrl(`${storageUrl}/${cleanPath}`);
        }

        setIsLoading(false);
      } catch (err) {
        setError('Failed to load image');
        setIsLoading(false);
      }
    };

    loadImage();
  }, [imagePath]);

  if (isLoading) {
    return (
      <Center h="400px" bg="gray.900" borderRadius="lg">
        <Spinner size="xl" color="white" />
      </Center>
    );
  }

  if (error) {
    return (
      <Center h="400px" bg="gray.900" borderRadius="lg">
        <Text color="red.400">{error}</Text>
      </Center>
    );
  }

  return (
    <Box
      ref={containerRef}
      position="relative"
      h="500px"
      bg="gray.900"
      borderRadius="lg"
      overflow="hidden"
    >
      {imageUrl ? (
        <Box position="relative" w="100%" h="100%">
          <Image
            src={imageUrl}
            alt="Medical Image"
            objectFit="contain"
            w="100%"
            h="100%"
          />
          
          {/* Saliency overlay */}
          {saliencyMaps && saliencyMaps.length > 0 && (
            <Box
              position="absolute"
              top={0}
              left={0}
              w="100%"
              h="100%"
              pointerEvents="none"
            >
              {saliencyMaps.map((map) => {
                const storageUrl = process.env.NEXT_PUBLIC_STORAGE_URL || 'http://localhost:4000/storage';
                return (
                  <Image
                    key={map.id}
                    src={`${storageUrl}/${map.filePath}`}
                    alt={`Saliency map for ${map.findingLabel}`}
                    objectFit="contain"
                    w="100%"
                    h="100%"
                    opacity={0.6}
                    mixBlendMode="screen"
                  />
                );
              })}
            </Box>
          )}
        </Box>
      ) : (
        <Center h="100%" flexDirection="column">
          <Text color="gray.400" mb={2}>DICOM Viewer</Text>
          <Text color="gray.500" fontSize="sm" textAlign="center" px={4}>
            For DICOM files, a full Cornerstone.js integration is required.
            <br />
            This is a placeholder for development purposes.
          </Text>
        </Center>
      )}

      {/* Viewer controls would go here */}
      <Box
        position="absolute"
        bottom={0}
        left={0}
        right={0}
        p={3}
        bg="blackAlpha.600"
      >
        <Text color="white" fontSize="xs" textAlign="center">
          Use scroll to zoom • Drag to pan
        </Text>
      </Box>
    </Box>
  );
}
