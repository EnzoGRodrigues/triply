package app.triply.roteiros;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Motor de roteiros das micro viagens do Triply. Stateless: calcula percursos, otimiza a
 * ordem das paradas e busca lugares no Photon. Quem chama é o back-end Next (servidor a servidor).
 */
@SpringBootApplication
public class RoteirosApplication {

    public static void main(String[] args) {
        SpringApplication.run(RoteirosApplication.class, args);
    }
}
