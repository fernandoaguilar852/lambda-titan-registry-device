import {
  SwaggerSuccessResponse,
  SwaggerErrorResponse,
  SwaggerResponseHeaders,
  SwaggerMessageResponse,
  SwaggerErrorItem,
  SwaggerPagination,
} from './swaggerTypes';

/** Constructor de respuestas en formato Swagger (contratos Titan). */
export class SwaggerResponseBuilder {
  static buildSuccessResponse<T>(
    statusCode: number,
    data: T,
    messageUuid: string,
    requestAppId: string,
    responseCode: string = '0000',
    responseMessage: string = 'Success',
    responseDetails: string = 'Operacion exitosa',
    pagination?: SwaggerPagination,
  ): SwaggerSuccessResponse<T> {
    const headers: SwaggerResponseHeaders = {
      httpStatusCode: statusCode,
      httpStatusDesc: this.getStatusDescription(statusCode),
      messageUuid,
      requestDatetime: new Date().toISOString(),
      requestAppId,
    };
    const messageResponse: SwaggerMessageResponse = { responseCode, responseMessage, responseDetails };
    const response: SwaggerSuccessResponse<T> = { headers, messageResponse, data };
    if (pagination) response.pagination = pagination;
    return response;
  }

  static buildErrorResponse(
    statusCode: number,
    errors: SwaggerErrorItem[],
    messageUuid: string,
    requestAppId: string,
    responseCode?: string,
    responseMessage?: string,
    responseDetails?: string,
  ): SwaggerErrorResponse {
    const headers: SwaggerResponseHeaders = {
      httpStatusCode: statusCode,
      httpStatusDesc: this.getStatusDescription(statusCode),
      messageUuid,
      requestDatetime: new Date().toISOString(),
      requestAppId,
    };
    const messageResponse: SwaggerMessageResponse = {
      responseCode: responseCode || `0${statusCode}`,
      responseMessage: responseMessage || this.getDefaultErrorMessage(statusCode),
      responseDetails: responseDetails || this.getDefaultErrorDetails(statusCode),
    };
    return { headers, messageResponse, errors };
  }

  static buildErrorItem(errorCode: string, errorDetail: string): SwaggerErrorItem {
    return { errorCode, errorDetail };
  }

  private static getStatusDescription(statusCode: number): string {
    const map: Record<number, string> = {
      200: 'OK', 201: 'CREATED', 400: 'BAD_REQUEST', 401: 'UNAUTHORIZED', 403: 'FORBIDDEN',
      404: 'NOT_FOUND', 405: 'METHOD_NOT_ALLOWED', 409: 'CONFLICT', 415: 'UNSUPPORTED_MEDIA_TYPE',
      500: 'INTERNAL_SERVER_ERROR',
    };
    return map[statusCode] || 'UNKNOWN';
  }

  private static getDefaultErrorMessage(statusCode: number): string {
    const map: Record<number, string> = {
      400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found',
      409: 'Conflict', 500: 'Internal Server Error',
    };
    return map[statusCode] || 'Error';
  }

  private static getDefaultErrorDetails(statusCode: number): string {
    const map: Record<number, string> = {
      400: 'Datos de entrada invalidos', 401: 'Token invalido o ausente', 403: 'Sin permisos suficientes',
      404: 'Recurso no encontrado', 409: 'El recurso ya existe o viola una restriccion', 500: 'Error interno del servidor',
    };
    return map[statusCode] || 'Ocurrio un error';
  }
}
