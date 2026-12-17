import type { PasswordHasher } from '#modules/identity/application/ports/passwordHasher.ts';
import type { TokenService } from '#modules/identity/application/ports/tokenService.ts';
import { InvalidCredentialsError } from '#modules/identity/domain/errors/invalidCredentialsError.ts';
import type { UserRepository } from '#modules/identity/domain/repositories/userRepository.ts';
import { Email } from '#modules/identity/domain/valueObjects/email.ts';

export interface LoginUserInput {
    email: string;
    password: string;
}

export interface LoginUserResult {
    accessToken: string;
    expiresInSeconds: number;
}

export class LoginUser {
    private readonly userRepository: UserRepository;
    private readonly passwordHasher: PasswordHasher;
    private readonly tokenService: TokenService;
    private readonly dummyPasswordHash: string;

    constructor(
        userRepository: UserRepository,
        passwordHasher: PasswordHasher,
        tokenService: TokenService,
        dummyPasswordHash: string,
    ) {
        this.userRepository = userRepository;
        this.passwordHasher = passwordHasher;
        this.tokenService = tokenService;
        this.dummyPasswordHash = dummyPasswordHash;
    }

    async execute(input: LoginUserInput): Promise<LoginUserResult> {
        const email = new Email(input.email);

        const existingUser = await this.userRepository.findByEmail(email);

        const passwordHash = existingUser?.passwordHash ?? this.dummyPasswordHash;

        const validPassword = await this.passwordHasher.verify(input.password, passwordHash);

        if (!existingUser || !existingUser.isActive || !validPassword) {
            throw new InvalidCredentialsError();
        }

        const token = await this.tokenService.generateAccessToken({ userId: existingUser.id, role: existingUser.role });

        return token;
    }
}
