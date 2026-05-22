'use client';

import { HStack, Button, Text } from '@chakra-ui/react';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ currentPage, totalPages, onPageChange }: PaginationProps) {
  const pages = [];
  const maxVisiblePages = 5;

  let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
  let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

  if (endPage - startPage + 1 < maxVisiblePages) {
    startPage = Math.max(1, endPage - maxVisiblePages + 1);
  }

  for (let i = startPage; i <= endPage; i++) {
    pages.push(i);
  }

  return (
    <HStack justify="center" spacing={2}>
      <Button
        size="sm"
        variant="ghost"
        leftIcon={<FiChevronLeft />}
        onClick={() => onPageChange(currentPage - 1)}
        isDisabled={currentPage <= 1}
      >
        Previous
      </Button>

      {startPage > 1 && (
        <>
          <Button size="sm" variant="ghost" onClick={() => onPageChange(1)}>
            1
          </Button>
          {startPage > 2 && <Text color="gray.400">...</Text>}
        </>
      )}

      {pages.map((page) => (
        <Button
          key={page}
          size="sm"
          variant={page === currentPage ? 'solid' : 'ghost'}
          colorScheme={page === currentPage ? 'teal' : undefined}
          onClick={() => onPageChange(page)}
        >
          {page}
        </Button>
      ))}

      {endPage < totalPages && (
        <>
          {endPage < totalPages - 1 && <Text color="gray.400">...</Text>}
          <Button size="sm" variant="ghost" onClick={() => onPageChange(totalPages)}>
            {totalPages}
          </Button>
        </>
      )}

      <Button
        size="sm"
        variant="ghost"
        rightIcon={<FiChevronRight />}
        onClick={() => onPageChange(currentPage + 1)}
        isDisabled={currentPage >= totalPages}
      >
        Next
      </Button>
    </HStack>
  );
}
