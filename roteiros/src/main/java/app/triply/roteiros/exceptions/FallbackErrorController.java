package app.triply.roteiros.exceptions;

import org.springframework.boot.web.servlet.error.ErrorController;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.HttpServletRequest;

/**
 * Substitui o /error padrão do Spring Boot. Só recebe erros que acontecem fora dos
 * controllers (ex.: URL que o Tomcat rejeita); mesmo assim, responde no formato da API.
 */
@RestController
public class FallbackErrorController implements ErrorController {

    @RequestMapping("/error")
    ResponseEntity<ApiErrorResponse> error(HttpServletRequest request) {
        Object code = request.getAttribute(RequestDispatcher.ERROR_STATUS_CODE);
        int status = code instanceof Integer i ? i : 500;
        return ResponseEntity.status(status).body(ApiExceptionHandler.errorForStatus(status));
    }
}
