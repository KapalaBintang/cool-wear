import { ValidationError } from '@/shared/errors'
import {
  validateImageUploadRequest,
  type SignedUploadUrlResult,
} from '../domain/types'
import type { AdminRepository } from './ports'

export function createCreateProductImageUploadUrl(repo: AdminRepository) {
  return async function createProductImageUploadUrl(
    filename: string,
    contentType: string,
    fileSize?: number
  ): Promise<SignedUploadUrlResult> {
    const cleanFilename = filename?.trim()
    if (!cleanFilename) {
      throw new ValidationError('Nama file gambar wajib diisi.')
    }

    const validation = validateImageUploadRequest(contentType, fileSize)
    if (!validation.valid) {
      throw new ValidationError(validation.message || 'File gambar tidak valid.')
    }

    return repo.createProductImageUploadUrl(cleanFilename, contentType)
  }
}
