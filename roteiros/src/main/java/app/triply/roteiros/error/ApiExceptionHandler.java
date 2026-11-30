package app.triply.roteiros.error;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.TypeMismatchException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.lang.Nullable;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

import com.fasterxml.jackson.databind.JsonMappingException;

/**
 * Converte toda exceção no formato de erro da API. As exceções padrão do Spring MVC
 * (404, 405, 415, JSON inválido...) passam pelo {@link ResponseEntityExceptionHandler},
 * que já sabe o status certo; aqui só trocamos o corpo.
 */
@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    static final String MODE_MESSAGE = "Modo inválido. Use a_pe, bicicleta, transporte_publico ou carro.";
    static final String STOPS_MESSAGE = "Envie de 1 a 25 paradas.";

    @ExceptionHandler(ApiException.class)
    ResponseEntity<Object> handleApi(ApiException ex) {
        // Falha externa esperada: uma linha no log basta, sem stack trace.
        if (ex.status().is5xxServerError()) log.warn("{}: {}", ex.code(), String.valueOf(ex.getCause()));
        return ResponseEntity.status(ex.status())
                .body(ApiErrorResponse.of(ex.code(), ex.getMessage(), ex.fields()));
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<Object> handleUnexpected(Exception ex) {
        log.error("Erro inesperado", ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(ApiErrorResponse.of("INTERNAL_ERROR", "Erro interno. Tente novamente.", null));
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        Map<String, String> fields = new LinkedHashMap<>();
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            fields.putIfAbsent(error.getField(), error.getDefaultMessage());
        }
        return validation(fields);
    }

    @Override
    protected ResponseEntity<Object> handleHandlerMethodValidationException(
            HandlerMethodValidationException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        Map<String, String> fields = new LinkedHashMap<>();
        ex.getParameterValidationResults().forEach(result -> {
            String name = result.getMethodParameter().getParameterName();
            result.getResolvableErrors().forEach(error -> fields.putIfAbsent(name, error.getDefaultMessage()));
        });
        return validation(fields);
    }

    @Override
    protected ResponseEntity<Object> handleMissingServletRequestParameter(
            MissingServletRequestParameterException ex, HttpHeaders headers, HttpStatusCode status,
            WebRequest request) {
        return validation(Map.of(ex.getParameterName(), "Campo obrigatório."));
    }

    @Override
    protected ResponseEntity<Object> handleTypeMismatch(
            TypeMismatchException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        String name = ex instanceof MethodArgumentTypeMismatchException m ? m.getName() : ex.getPropertyName();
        return validation(Map.of(name == null ? "params" : name, "Valor inválido."));
    }

    /** JSON malformado, tipo errado ou enum desconhecido no corpo. */
    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(
            HttpMessageNotReadableException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        JsonMappingException mapping = findCause(ex, JsonMappingException.class);
        if (mapping == null || mapping.getPath().isEmpty()) {
            return validation(Map.of("body", "Envie um corpo JSON válido."));
        }
        String field = jsonPath(mapping.getPath());
        String message = switch (field) {
            case "mode" -> MODE_MESSAGE;
            case "stops" -> STOPS_MESSAGE;
            default -> "Valor inválido.";
        };
        return validation(Map.of(field, message));
    }

    /** Demais exceções padrão do MVC: mantém o status e põe o corpo no nosso formato. */
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(
            Exception ex, @Nullable Object body, HttpHeaders headers, HttpStatusCode statusCode, WebRequest request) {
        ApiErrorResponse error = errorForStatus(statusCode.value());
        if (statusCode.is5xxServerError()) log.error("Erro do Spring MVC", ex);
        return ResponseEntity.status(statusCode).headers(headers).body(error);
    }

    /**
     * Corpo de erro a partir só do status HTTP. Os códigos ficam dentro dos que a API do Next
     * conhece (VALIDATION_ERROR, NOT_FOUND, INTERNAL_ERROR); o status HTTP diz o resto.
     */
    public static ApiErrorResponse errorForStatus(int status) {
        return switch (status) {
            case 404 -> ApiErrorResponse.of("NOT_FOUND", "Recurso não encontrado.", null);
            case 405 -> ApiErrorResponse.of("VALIDATION_ERROR", "Método HTTP não permitido neste recurso.", null);
            case 415 -> ApiErrorResponse.of("VALIDATION_ERROR", "Envie o corpo em JSON (Content-Type: application/json).", null);
            default -> status >= 500
                    ? ApiErrorResponse.of("INTERNAL_ERROR", "Erro interno. Tente novamente.", null)
                    : ApiErrorResponse.of("VALIDATION_ERROR", ApiException.VALIDATION_MESSAGE, null);
        };
    }

    private static ResponseEntity<Object> validation(Map<String, String> fields) {
        return ResponseEntity.badRequest()
                .body(ApiErrorResponse.of("VALIDATION_ERROR", ApiException.VALIDATION_MESSAGE, fields));
    }

    /** Monta "stops[0].latitude" a partir do caminho do Jackson. */
    private static String jsonPath(List<JsonMappingException.Reference> path) {
        StringBuilder sb = new StringBuilder();
        for (JsonMappingException.Reference ref : path) {
            if (ref.getFieldName() != null) {
                if (!sb.isEmpty()) sb.append('.');
                sb.append(ref.getFieldName());
            } else if (ref.getIndex() >= 0) {
                sb.append('[').append(ref.getIndex()).append(']');
            }
        }
        return sb.toString();
    }

    private static <T extends Throwable> T findCause(Throwable ex, Class<T> type) {
        for (Throwable t = ex; t != null; t = t.getCause()) {
            if (type.isInstance(t)) return type.cast(t);
            if (t.getCause() == t) break;
        }
        return null;
    }
}
