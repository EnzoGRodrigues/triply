package app.triply.roteiros.exceptions;

import java.util.Map;

import org.springframework.http.HttpStatus;

/** Erro esperado, com status, código e mensagem prontos para o cliente. */
public class ApiException extends RuntimeException {

    public static final String VALIDATION_MESSAGE = "Confira os dados enviados.";
    public static final String PLACES_UNAVAILABLE_MESSAGE =
            "Não foi possível buscar lugares agora. Tente de novo em instantes.";

    private final HttpStatus status;
    private final String code;
    private final Map<String, String> fields;

    public ApiException(HttpStatus status, String code, String message, Map<String, String> fields, Throwable cause) {
        super(message, cause);
        this.status = status;
        this.code = code;
        this.fields = fields;
    }

    /** 400 com mensagens por campo. */
    public static ApiException validation(Map<String, String> fields) {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", VALIDATION_MESSAGE, fields, null);
    }

    /** 502: o Photon falhou (timeout, status de erro, resposta inválida). */
    public static ApiException placesUnavailable(Throwable cause) {
        return new ApiException(HttpStatus.BAD_GATEWAY, "EXTERNAL_API_ERROR", PLACES_UNAVAILABLE_MESSAGE, null, cause);
    }

    public HttpStatus status() {
        return status;
    }

    public String code() {
        return code;
    }

    public Map<String, String> fields() {
        return fields;
    }
}
