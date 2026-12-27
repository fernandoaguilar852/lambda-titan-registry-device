// Tipos para formato de respuesta Swagger (contratos Titan)

export interface SwaggerResponseHeaders {
  httpStatusCode: number;
  httpStatusDesc: string;
  messageUuid: string;
  requestDatetime: string;
  requestAppId: string;
}

export interface SwaggerMessageResponse {
  responseCode: string;
  responseMessage: string;
  responseDetails: string;
}

export interface SwaggerErrorItem {
  errorCode: string;
  errorDetail: string;
}

export interface SwaggerPagination {
  totalElement: number;
  pageSize: number;
  pageNumber: number;
  hasMoreElements: boolean;
}

export interface SwaggerSuccessResponse<T> {
  headers: SwaggerResponseHeaders;
  messageResponse: SwaggerMessageResponse;
  data: T;
  pagination?: SwaggerPagination;
}

export interface SwaggerErrorResponse {
  headers: SwaggerResponseHeaders;
  messageResponse: SwaggerMessageResponse;
  errors: SwaggerErrorItem[];
}
